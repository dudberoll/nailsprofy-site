import React, { useLayoutEffect, useRef, useState } from 'react';
import { blogArticles, blogCategories, formatBlogDate, type BlogArticle } from '../../../../../website/src/data/blog';
import { Popover } from 'radix-ui';
import { ChevronDown, ImagePlus } from 'lucide-react';
import { DatePicker } from './date-picker';
import { ArticleDocument, parseBody } from './ArticleDocument';
import { FoxIcon } from './FoxIcon';
import { RevealCard } from './RevealCard';
import './BlogPage.css';

const PAGE_SIZE = 12;
const STORAGE_KEY = 'nailsprofi-demo-blog';
type BlogChanges = { articles: BlogArticle[]; deleted: string[] };
const emptyChanges: BlogChanges = { articles: [], deleted: [] };
function newArticle(): BlogArticle {
  const now = new Date(); const id = crypto.randomUUID();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} 00:00:00`;
  return { id, wp_id: -Date.now(), slug: `statya-${id}`, url: `/blog/statya-${id}/`, date, category: 'Советы', title: '', text: '', readingTime: '', body: [''], tips: [] };
}

export function BlogPage() {
  const [changes, setChanges] = useState<BlogChanges>(() => { try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); return Array.isArray(saved?.articles) && Array.isArray(saved?.deleted) ? saved : emptyChanges; } catch { return emptyChanges; } });
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Все');
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<BlogArticle | null>(null);
  const [creating, setCreating] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');
  const articles = [...changes.articles.filter(item => !blogArticles.some(original => original.id === item.id)), ...blogArticles.map(item => changes.articles.find(saved => saved.id === item.id) || item)].filter(item => !changes.deleted.includes(item.id)).sort((a, b) => b.date.localeCompare(a.date));
  const filtered = articles.filter(article => (category === 'Все' || article.category === category) && `${article.title} ${article.text}`.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')));
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const shown = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  function saveChanges(next: BlogChanges) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); setChanges(next); setError(''); return true; } catch { setError('Не удалось сохранить изменения в браузере.'); return false; } }
  function remove(ids: string[]) {
    if (!ids.length || !window.confirm(`Удалить статей: ${ids.length}?`)) return false;
    if (!saveChanges({ articles: changes.articles.filter(item => !ids.includes(item.id)), deleted: [...new Set([...changes.deleted, ...ids])] })) return false;
    setSelected([]); setSelecting(false); setOpened(null); return true;
  }
  return <section className="masters-page blog-editor">
    <div className="masters-heading"><div className="masters-title"><FoxIcon /><div><h1>Блог</h1><p>Статей: {articles.length}</p></div></div><div className="masters-actions">{selecting && <button type="button" className="masters-cancel" onClick={() => { setSelecting(false); setSelected([]); }}>Отмена</button>}<button type="button" className="masters-delete" disabled={selecting && !selected.length} onClick={() => selecting ? remove(selected) : setSelecting(true)}>Удалить{selected.length > 0 && ` (${selected.length})`}</button><button type="button" className="masters-add" onClick={() => { setCreating(true); setOpened(newArticle()); }}>Добавить</button></div></div>
    {error && !opened && <p className="masters-delete-error" role="alert">{error}</p>}
    <div className="blog-editor__tools"><input type="search" aria-label="Поиск статей" placeholder="Поиск статей" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /><div className="blog-editor__filters" aria-label="Категории статей">{blogCategories.map(item => <button key={item.slug} type="button" aria-pressed={category === item.label} onClick={() => { setCategory(item.label); setPage(1); }}>{item.label}</button>)}</div></div>
    {shown.length ? <div className="masters-grid blog-editor__grid">{shown.map(article => <button type="button" className={`master-card-button blog-editor__card-button${selecting && selected.includes(article.id) ? ' is-selected' : ''}`} key={article.id} aria-pressed={selecting ? selected.includes(article.id) : undefined} onClick={() => selecting ? setSelected(ids => ids.includes(article.id) ? ids.filter(id => id !== article.id) : [...ids, article.id]) : (setCreating(false), setOpened(article))}><RevealCard className="master-card blog-editor__card" maxTilt={6}><div className="blog-editor__copy"><p className="blog-editor__category">{article.category}</p><h2>{article.title}</h2><p className="blog-editor__excerpt">{article.text}</p><span className="blog-editor__date">{formatBlogDate(article.date)}</span></div></RevealCard></button>)}</div> : <p className="blog-editor__empty">Статьи не найдены.</p>}
    {totalPages > 1 && <nav className="blog-editor__pagination" aria-label="Страницы блога"><button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Назад</button><span>Страница {currentPage} из {totalPages}</span><button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>Вперёд</button></nav>}
    {opened && <ArticlePreview article={opened} creating={creating} onClose={() => { setOpened(null); setError(''); }} onDelete={() => remove([opened.id])} onSave={updated => { const saved = saveChanges({ ...changes, articles: [...changes.articles.filter(item => item.id !== updated.id), updated] }); if (saved) setOpened(updated); return saved; }} error={error} />}
  </section>;
}

function ArticlePreview({ article, creating, onClose, onDelete, onSave, error }: { article: BlogArticle; creating: boolean; onClose: () => void; onDelete: () => void; onSave: (article: BlogArticle) => boolean; error: string }) {
  const [editing, setEditing] = useState(creating);
  const [draft, setDraft] = useState(article);
  const [dirty, setDirty] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState('');
  const [formError, setFormError] = useState('');
  const imageInput = useRef<HTMLInputElement>(null);
  const addImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) { setImageError('Выберите фото в формате JPEG, PNG, WebP или GIF.'); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === 'string') { setImageError(''); setEditing(true); setPendingImage(reader.result); } };
    reader.onerror = () => setImageError('Не удалось прочитать фото. Попробуйте ещё раз.');
    reader.readAsDataURL(file);
  };
  const close = () => { if (!dirty || window.confirm('Закрыть статью без сохранения изменений?')) dialog.current?.close(); };
  const save = () => {
    if (!draft.title.trim()) { setFormError('Введите название статьи.'); titleRef.current?.focus(); return; }
    const plainText = draft.body.filter(line => !line.startsWith('![Фото](data:image/')).map(line => line.replace(/^(?:#{2,3}|-|\d+\.)\s+/, '').replace(/[*_]/g, '')).join(' ').trim();
    if (!plainText) { setFormError('Добавьте текст статьи.'); return; }
    if (onSave({ ...draft, title: draft.title.trim(), text: creating ? plainText.slice(0, 200) : draft.text })) { setFormError(''); setDirty(false); }
  };
  const dialog = useRef<HTMLDialogElement>(null);
  const backdropPressed = useRef(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { dialog.current?.showModal(); }, []);
  useLayoutEffect(() => {
    const resize = () => { const title = titleRef.current; if (title) { title.style.height = "auto"; title.style.height = `${title.scrollHeight}px`; } };
    resize(); window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [editing, draft.title]);
  return <dialog ref={dialog} className="master-dialog blog-editor__dialog" aria-label="Статья" onClose={onClose} onCancel={event => { if (dirty && !window.confirm('Закрыть статью без сохранения изменений?')) event.preventDefault(); }} onPointerDown={event => { const r = event.currentTarget.getBoundingClientRect(); backdropPressed.current = event.target === event.currentTarget && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom); }} onClick={event => { const r = event.currentTarget.getBoundingClientRect(); if (backdropPressed.current && event.target === event.currentTarget && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) close(); backdropPressed.current = false; }}>
    <div className="master-dialog-header master-dialog-header-edit"><div className="master-floating-actions article-add-photo"><button type="button" onClick={() => imageInput.current?.click()}><ImagePlus size={16} />Добавить фото</button><input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={addImage} /></div><div className="master-floating-actions"><button type="button" onClick={onDelete}>Удалить</button>{editing ? <button type="button" onClick={save}>Сохранить</button> : <><button type="button" onClick={() => setEditing(true)}>Редактировать</button><button type="button" onClick={close}>Закрыть</button></>}</div></div>
    <div className="blog-editor__dialog-header"><div>{editing ? <div className="blog-editor__metadata"><Popover.Root><Popover.Trigger asChild><button type="button" className="blog-metadata-trigger" aria-label="Категория статьи">{draft.category}<ChevronDown size={14} /></button></Popover.Trigger><Popover.Content className="blog-category-popover" sideOffset={8} align="start" aria-label="Выбор категории">{blogCategories.filter(item => item.slug !== 'all').map(item => <Popover.Close asChild key={item.slug}><button type="button" aria-pressed={draft.category === item.label} onClick={() => { setDraft({ ...draft, category: item.label as BlogArticle['category'] }); setDirty(true); }}>{item.label}</button></Popover.Close>)}</Popover.Content></Popover.Root><span aria-hidden="true">·</span><DatePicker className="article-date-picker" locale="ru-RU" weekStartsOn={1} value={new Date(`${draft.date.slice(0, 10)}T00:00:00`)} onChange={date => { if (date) { const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; setDraft({ ...draft, date: `${day}${draft.date.slice(10) || ' 00:00:00'}` }); setDirty(true); } }} /></div> : <p>{article.category} · {formatBlogDate(article.date)}</p>}{editing ? <textarea ref={titleRef} className="blog-editor__title-input" aria-label="Заголовок статьи" placeholder="Введите название статьи" rows={2} value={draft.title} onChange={event => { setDraft({ ...draft, title: event.target.value }); setDirty(true); }} /> : <h2>{article.title}</h2>}</div></div>{(error || imageError || formError) && <p className="master-save-error" role="alert">{error || imageError || formError}</p>}{editing ? <ArticleDocument body={draft.body} pendingImage={pendingImage} onImageInserted={() => setPendingImage(null)} onChange={(body: string[]) => { setDraft({ ...draft, body }); setDirty(true); }} /> : <div className="blog-editor__body">{parseBody(article.body).map((block: any, index: number) => { const inline = (nodes: any[]) => nodes.map((node, i) => { const content = node.italic ? <em>{node.text}</em> : node.text; return node.bold ? <strong key={i}>{content}</strong> : <React.Fragment key={i}>{content}</React.Fragment>; }); if (block.type === 'image') return <img className="article-preview-image" key={index} src={block.src} alt="Фото в статье" />; if (block.type === 'bulleted-list' || block.type === 'numbered-list') { const items = block.children.map((item: any, i: number) => <li key={i}>{inline(item.children)}</li>); return block.type === 'numbered-list' ? <ol key={index}>{items}</ol> : <ul key={index}>{items}</ul>; } if (block.type === 'heading-two') return <h3 key={index}>{inline(block.children)}</h3>; if (block.type === 'heading-three') return <h4 key={index}>{inline(block.children)}</h4>; return <p key={index}>{inline(block.children)}</p>; })}</div>}
  </dialog>;
}
