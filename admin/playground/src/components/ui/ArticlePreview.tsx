import { photoAccept, photoError } from '../../../photo-policy.mjs';
import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  blogCategories,
  formatBlogDate,
  type BlogArticle,
} from '../../../../../website/src/data/blog-shared';
import { Popover } from 'radix-ui';
import { ChevronDown, ImagePlus } from 'lucide-react';
import { DatePicker } from './date-picker';
import { ArticleDocument, parseBody } from './ArticleDocument';
import { ArticlePhotoCrop, type Frame, type Mode } from './ArticlePhotoCrop';
import { parseImageSet } from './article-image';
import type { Media } from '../../drafts';
export type ArticlePhotos = {
  upload: (file: Blob) => Promise<Media>;
  readPhoto: (hash: string) => Promise<Blob>;
};
export default function ArticlePreview({
  article,
  creating,
  onClose,
  onDelete,
  onSave,
  error,
  photos,
}: {
  article: BlogArticle;
  creating: boolean;
  onClose: () => void;
  onDelete: () => void;
  onSave: (article: BlogArticle, media: Media[]) => Promise<boolean>;
  error: string;
  photos: ArticlePhotos;
}) {
  const [editing, setEditing] = useState(creating);
  const [draft, setDraft] = useState(article);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const attachments = useRef<Media[]>([]);
  type PhotoData = { src: string; mobile: string; originalId: string; frames: Record<Mode, Frame> };
  const [pendingImage, setPendingImage] = useState<PhotoData | null>(null);
  const [photoToCrop, setPhotoToCrop] = useState<{
    src: string;
    originalId: string;
    file?: Blob;
    frames?: Record<Mode, Frame>;
    update?: (images: PhotoData) => void;
  } | null>(null);
  const [imageError, setImageError] = useState('');
  const [formError, setFormError] = useState('');
  const imageInput = useRef<HTMLInputElement>(null);
  const addImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const problem = photoError(file);
    if (problem) {
      setImageError(problem);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageError('');
        setPhotoToCrop({ src: reader.result, originalId: '', file });
      }
    };
    reader.onerror = () => setImageError('Не удалось прочитать фото. Попробуйте ещё раз.');
    reader.readAsDataURL(file);
  };
  const editPhoto = async (
    item: Partial<PhotoData> & { src: string },
    update: (images: PhotoData) => void,
  ) => {
    try {
      const blob = item.originalId
        ? await photos.readPhoto(item.originalId)
        : await (await fetch(item.src)).blob();
      if (!blob) throw Error();
      const originalId = item.originalId || '';
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImageError('');
          setPhotoToCrop({
            src: reader.result,
            originalId,
            ...(!item.originalId ? { file: blob } : {}),
            frames: item.frames,
            update,
          });
        }
      };
      reader.onerror = () => setImageError('Не удалось открыть исходную фотографию.');
      reader.readAsDataURL(blob);
    } catch {
      setImageError('Не удалось открыть исходную фотографию.');
    }
  };
  const close = () => {
    if (saving) return;
    if (!dirty || window.confirm('Закрыть статью без сохранения изменений?')) dialog.current?.close();
  };
  const save = async () => {
    if (saving) return;
    if (!draft.title.trim()) {
      setFormError('Введите название статьи.');
      titleRef.current?.focus();
      return;
    }
    const plainText = draft.body
      .filter((line) => !parseImageSet(line))
      .map((line) => line.replace(/^(?:#{2,3}|-|\d+\.)\s+/, '').replace(/[*_]/g, ''))
      .join(' ')
      .trim();
    if (!plainText) {
      setFormError('Добавьте текст статьи.');
      return;
    }
    setSaving(true);
    try {
      const updated = {
        ...draft,
        title: draft.title.trim(),
        text: creating ? plainText.slice(0, 200) : draft.text,
      };
      if (await onSave(updated, attachments.current)) {
        setDraft(updated);
        setFormError('');
        setDirty(false);
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };
  const dialog = useRef<HTMLDialogElement>(null);
  const backdropPressed = useRef(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);
  useLayoutEffect(() => {
    const resize = () => {
      const title = titleRef.current;
      if (title) {
        title.style.height = 'auto';
        title.style.height = `${title.scrollHeight}px`;
      }
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [editing, draft.title]);
  return (
    <dialog
      ref={dialog}
      className="master-dialog blog-editor__dialog"
      aria-label="Статья"
      onClose={onClose}
      onCancel={(event) => {
        if (saving) {
          event.preventDefault();
          return;
        }
        if (dirty && !window.confirm('Закрыть статью без сохранения изменений?')) event.preventDefault();
      }}
      onPointerDown={(event) => {
        const r = event.currentTarget.getBoundingClientRect();
        backdropPressed.current =
          event.target === event.currentTarget &&
          (event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom);
      }}
      onClick={(event) => {
        const r = event.currentTarget.getBoundingClientRect();
        if (
          backdropPressed.current &&
          event.target === event.currentTarget &&
          (event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom)
        )
          close();
        backdropPressed.current = false;
      }}
    >
      {photoToCrop && (
        <ArticlePhotoCrop
          src={photoToCrop.src}
          initialFrames={photoToCrop.frames}
          onCancel={() => setPhotoToCrop(null)}
          onApply={async (images) => {
            let originalId = photoToCrop.originalId;
            if (photoToCrop.file) {
              const media = await photos.upload(photoToCrop.file);
              attachments.current.push(media);
              originalId = media.hash;
            }
            const result = { ...images, originalId };
            if (photoToCrop.update) photoToCrop.update(result);
            else {
              setEditing(true);
              setPendingImage(result);
            }
            setPhotoToCrop(null);
          }}
        />
      )}
      <div className="master-dialog-header master-dialog-header-edit">
        <div className="master-floating-actions article-add-photo">
          <button type="button" onClick={() => imageInput.current?.click()}>
            <ImagePlus size={16} />
            Добавить фото
          </button>
          <input ref={imageInput} type="file" accept={photoAccept} hidden onChange={addImage} />
        </div>
        <div className="master-floating-actions">
          <button type="button" onClick={onDelete} disabled={saving}>
            Удалить
          </button>
          {editing ? (
            <button type="button" onClick={save} disabled={saving}>
              Сохранить
            </button>
          ) : (
            <>
              <button type="button" onClick={() => setEditing(true)}>
                Редактировать
              </button>
              <button type="button" onClick={close}>
                Закрыть
              </button>
            </>
          )}
        </div>
      </div>
      <div className="blog-editor__dialog-header">
        <div>
          {editing ? (
            <div className="blog-editor__metadata">
              <Popover.Root>
                <Popover.Trigger asChild>
                  <button type="button" className="blog-metadata-trigger" aria-label="Категория статьи">
                    {draft.category}
                    <ChevronDown size={14} />
                  </button>
                </Popover.Trigger>
                <Popover.Content
                  className="blog-category-popover"
                  sideOffset={8}
                  align="start"
                  aria-label="Выбор категории"
                >
                  {blogCategories
                    .filter((item) => item.slug !== 'all')
                    .map((item) => (
                      <Popover.Close asChild key={item.slug}>
                        <button
                          type="button"
                          aria-pressed={draft.category === item.label}
                          onClick={() => {
                            setDraft({ ...draft, category: item.label as BlogArticle['category'] });
                            setDirty(true);
                          }}
                        >
                          {item.label}
                        </button>
                      </Popover.Close>
                    ))}
                </Popover.Content>
              </Popover.Root>
              <span aria-hidden="true">·</span>
              <DatePicker
                className="article-date-picker"
                locale="ru-RU"
                weekStartsOn={1}
                value={new Date(`${draft.date.slice(0, 10)}T00:00:00`)}
                onChange={(date) => {
                  if (date) {
                    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
                    setDraft({ ...draft, date: `${day}${draft.date.slice(10) || ' 00:00:00'}` });
                    setDirty(true);
                  }
                }}
              />
            </div>
          ) : (
            <p>
              {article.category} · {formatBlogDate(article.date)}
            </p>
          )}
          {editing ? (
            <textarea
              ref={titleRef}
              className="blog-editor__title-input"
              aria-label="Заголовок статьи"
              placeholder="Введите название статьи"
              rows={2}
              value={draft.title}
              onChange={(event) => {
                setDraft({ ...draft, title: event.target.value });
                setDirty(true);
              }}
            />
          ) : (
            <h2>{article.title}</h2>
          )}
        </div>
      </div>
      {(error || imageError || formError) && (
        <p className="master-save-error" role="alert">
          {error || imageError || formError}
        </p>
      )}
      {editing ? (
        <ArticleDocument
          body={draft.body}
          onEditImage={editPhoto}
          pendingImage={pendingImage}
          onImageInserted={() => setPendingImage(null)}
          onChange={(body: string[]) => {
            setDraft({ ...draft, body });
            setDirty(true);
          }}
        />
      ) : (
        <div className="blog-editor__body">
          {parseBody(article.body).map((block: any, index: number) => {
            const inline = (nodes: any[]) =>
              nodes.map((node, i) => {
                const content = node.italic ? <em>{node.text}</em> : node.text;
                return node.bold ? (
                  <strong key={i}>{content}</strong>
                ) : (
                  <React.Fragment key={i}>{content}</React.Fragment>
                );
              });
            if (block.type === 'image')
              return (
                <img key={index} className="article-preview-image" src={block.src} alt="Фото в статье" />
              );
            if (block.type === 'bulleted-list' || block.type === 'numbered-list') {
              const items = block.children.map((item: any, i: number) => (
                <li key={i}>{inline(item.children)}</li>
              ));
              return block.type === 'numbered-list' ? (
                <ol key={index}>{items}</ol>
              ) : (
                <ul key={index}>{items}</ul>
              );
            }
            if (block.type === 'heading-two') return <h3 key={index}>{inline(block.children)}</h3>;
            if (block.type === 'heading-three') return <h4 key={index}>{inline(block.children)}</h4>;
            return <p key={index}>{inline(block.children)}</p>;
          })}
        </div>
      )}
    </dialog>
  );
}
