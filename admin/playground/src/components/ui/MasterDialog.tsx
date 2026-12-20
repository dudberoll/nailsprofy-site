import { photoAccept, maxPhotoBytes } from '../../../photo-policy.mjs';
import React, { useEffect, useRef, useState } from 'react';
import type { CropPosition } from './PhotoCrop';
import { AnimatedFileUpload } from './animated-file-upload';
import { type Master } from './master';
import type { Media } from '../../drafts';
export type MasterEditorProps = {
  upload: (file: Blob) => Promise<Media>;
  readPhoto: (hash: string, type?: string) => Promise<Blob>;
  onSave: (id: string, value: Master | null, media?: Media[]) => Promise<void>;
};
export function MasterDialog({
  editing,
  onClose,
  upload,
  readPhoto,
  onSave,
}: MasterEditorProps & { editing: Master | null; onClose: () => void }) {
  const backdropPressed = useRef(false);
  const addDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    addDialog.current?.showModal();
  }, []);
  const [photo, setPhoto] = useState(editing?.photo ?? '');
  const [original, setOriginal] = useState<File | null>(null);
  const [crop, setCrop] = useState<CropPosition | undefined>(editing?.crop);
  const [originalUrl, setOriginalUrl] = useState('');
  const [loadingOriginal, setLoadingOriginal] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!editing?.originalHash) {
      setOriginalUrl('');
      setLoadingOriginal(false);
      return;
    }
    let active = true;
    let url = '';
    setLoadingOriginal(true);
    readPhoto(editing.originalHash, editing.originalType)
      .then((blob) => {
        if (!active) return;
        if (!blob) throw Error();
        url = URL.createObjectURL(blob);
        setOriginalUrl(url);
      })
      .catch(() => {
        if (active) setSaveError('Не удалось открыть исходную фотографию. Выберите фото заново.');
      })
      .finally(() => {
        if (active) setLoadingOriginal(false);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [editing, readPhoto]);
  const [saveError, setSaveError] = useState('');
  async function saveMaster(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') || '').trim();
    const level = String(form.get('level') || '').trim();
    const experience = String(form.get('experience') || '').trim();
    const text = String(form.get('text') || '').trim();
    if (!title || !level || !text || !photo) {
      setSaveError('Добавьте фотографию, имя, специализацию и описание.');
      return;
    }
    if (saving || loadingOriginal || (editing?.originalHash && !originalUrl && !original)) return;
    setSaving(true);
    try {
      const id = editing?.id || crypto.randomUUID();
      const uploaded = original ? await upload(original) : null;
      const next = {
        ...editing,
        id,
        title,
        level,
        experience,
        text,
        photo,
        visible: true,
        ...(uploaded ? { originalHash: uploaded.hash, originalType: uploaded.type } : {}),
        ...(crop ? { crop } : {}),
      };
      if (uploaded) {
        delete next.originalSource;
        if (!crop) delete next.crop;
      } else if (crop && !next.originalHash && !next.originalSource && editing?.photo.startsWith('/images/'))
        next.originalSource = editing.photo;
      await onSave(id, next, uploaded ? [uploaded] : []);
      setPhoto('');
      setSaveError('');
      addDialog.current?.close();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Не удалось сохранить мастера.');
    } finally {
      setSaving(false);
    }
  }
  async function deleteMaster() {
    if (!editing || saving || !window.confirm(`Удалить мастера «${editing.title}» в черновиках?`)) return;
    setSaving(true);
    try {
      await onSave(editing.id, null);
      addDialog.current?.close();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Не удалось удалить мастера.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={addDialog}
      className="master-dialog"
      aria-labelledby="new-master-title"
      onPointerDown={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        backdropPressed.current =
          event.target === event.currentTarget &&
          (event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom);
      }}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          !saving &&
          backdropPressed.current &&
          event.target === event.currentTarget &&
          (event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom)
        )
          event.currentTarget.close();
        backdropPressed.current = false;
      }}
      onClose={onClose}
      onCancel={(event) => {
        if (saving) event.preventDefault();
      }}
    >
      <div className={`master-dialog-header${editing ? ' master-dialog-header-edit' : ''}`}>
        <div>
          <h2 id="new-master-title">{editing ? 'Редактировать мастера' : 'Новый мастер'}</h2>
          {!editing && <p>Фотография и информация о мастере</p>}
        </div>
        {editing ? (
          <div className="master-floating-actions">
            <button type="button" onClick={deleteMaster} disabled={saving}>
              Удалить
            </button>
            <button type="submit" form="master-form" disabled={saving || loadingOriginal}>
              Сохранить
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="master-dialog-close"
            disabled={saving}
            aria-label="Закрыть"
            onClick={() => addDialog.current?.close()}
          >
            ×
          </button>
        )}
      </div>
      <form id="master-form" className="master-dialog-content" onSubmit={saveMaster}>
        {!loadingOriginal && (
          <AnimatedFileUpload
            multiple={false}
            accept={photoAccept} maxSize={maxPhotoBytes}
            dropTitle="Перетащите фотографию сюда"
            dropSubtitle="или выберите на устройстве · JPG, PNG, WebP"
            uploadHandler={async () => {}}
            onPhotoChange={setPhoto}
            onOriginalChange={(file) => {
              setOriginal(file);
              setCrop(undefined);
            }}
            onCropPosition={setCrop}
            initialCrop={editing?.crop}
            initialPhoto={
              editing ? originalUrl || editing.originalSource || editing.photo : undefined
            }
          />
        )}
        {loadingOriginal && <p role="status">Загружаем фотографию…</p>}
        <div className="master-fields">
          <label>
            <span className="master-field-label">Имя мастера</span>
            <input
              type="text"
              placeholder="Имя мастера"
              name="title"
              defaultValue={editing?.title}
              autoComplete="name"
            />
          </label>
          <label>
            <span className="master-field-label">Специализация</span>
            <input type="text" placeholder="Специализация" name="level" defaultValue={editing?.level} />
          </label>
          <label>
            <span className="master-field-label">Опыт</span>
            <input type="text" placeholder="Опыт" name="experience" defaultValue={editing?.experience} />
          </label>
          <label className="master-description">
            <span className="master-field-label">Описание</span>
            <textarea rows={4} placeholder="Описание" name="text" defaultValue={editing?.text} />
          </label>
        </div>
        {saveError && (
          <p className="master-save-error" role="alert">
            {saveError}
          </p>
        )}
        {!editing && (
          <>
            <button className="master-submit" type="submit" disabled={saving || loadingOriginal}>
              Сохранить мастера
            </button>
            <p className="master-save-note">Сохраняется локально в папке проекта.</p>
          </>
        )}
      </form>
    </dialog>
  );
}
