import { photoAccept, photoError } from '../../../photo-policy.mjs';
import React, { useEffect, useRef, useState } from 'react';
import type { Media } from '../../drafts';
import { draftPhotoUrl } from '../../draft-content';
import { CircularOrbit } from './CircularOrbit';
import { CatalogHeader, CatalogCard, useCatalogSelection } from './Catalog';
import { SettleModal } from './SettleModal';
import './CatalogGrid.css';
import './PortfolioPage.css';

type Work = { id: string; title: string; photo: string; sourceHash?: string };


export function PortfolioPage({ commit, items, openId, onRemove, onSave, upload }: {
  commit: string;
  items: Work[];
  openId?: string;
  onRemove: (ids: string[]) => Promise<void>;
  onSave: (id: string, value: Work | null, media?: Media[]) => Promise<void>;
  upload: (file: Blob) => Promise<Media>;
}) {
  const portfolioPhoto = (path: string) => path.startsWith('/images/') ? path + '?v=' + commit : path;
  const [search, setSearch] = useState('');
  const selection=useCatalogSelection();
  const [editing, setEditing] = useState<Work | null>();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const backdrop = useRef(false);
  const filtered = items.filter(item => item.title.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')));

  function open(work: Work | null) {
    setFile(null);
    setDirty(false);
    setError('');
    setEditing(work);
  }
  useEffect(() => {
    const item = openId ? items.find(work => work.id === openId) : undefined;
    if (item) open(item);
  }, [openId]);
  useEffect(() => {
    if (editing !== undefined && !dialog.current?.open) dialog.current?.showModal();
  }, [editing]);
  useEffect(() => {
    setPreview('');
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);


  function close() {
    if (busy) return;
    if (dirty) setConfirmClose(true);
    else dialog.current?.close();
  }
  async function remove(ids: string[]) {
    if (busy || !ids.length || !window.confirm(`Отметить работы к удалению в черновиках (${ids.length})?`)) return;
    setBusy(true);
    setError('');
    try {
      await onRemove(ids);
      selection.reset();
      dialog.current?.close();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Не удалось сохранить удаление.');
    } finally { setBusy(false); }
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!file && !editing) { setError('Выберите фотографию работы.'); return; }
    const problem = file && photoError(file); if (problem) { setError(problem); return; }
    const data = new FormData(event.currentTarget);
    const id = editing?.id || crypto.randomUUID();
    const title = String(data.get('title') || '').trim() || editing?.title || file?.name || 'Работа';
    setBusy(true);
    setError('');
    try {
      const attachment = file ? await upload(file) : null;
      const photo = attachment ? draftPhotoUrl(attachment) : editing?.photo || '';
      await onSave(id, { ...editing, id, title, photo }, attachment ? [attachment] : []);
      dialog.current?.close();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Не удалось сохранить работу.');
    } finally { setBusy(false); }
  }

  const editorPhoto = preview || (editing ? portfolioPhoto(editing.photo) : '');
  return <section className="masters-page portfolio-page">
    <CatalogHeader category="portfolio" icon={<CircularOrbit compact images={items.slice(0, 8).map(item => portfolioPhoto(item.photo))} />} selection={selection} empty={!items.length} busy={busy} onRemove={remove} onAdd={()=>{open(null)}}><p>Работ: {items.length}</p></CatalogHeader>
    {error && editing === undefined && <p className="masters-delete-error" role="alert">{error}</p>}
    <div className="blog-editor__tools">
      <input type="search" aria-label="Поиск работ" placeholder="Поиск работ" value={search} onChange={event => { setSearch(event.target.value); selection.reset(); }} />
    </div>
    <div className="masters-grid catalog-grid">
      {filtered.map(item => <CatalogCard key={item.id} id={item.id} selection={selection} busy={busy} label={item.title} onOpen={()=>{open(item)}}>
          <img className="portfolio-card__photo" src={portfolioPhoto(item.photo)} alt="" loading="lazy" decoding="async" />
          {item.sourceHash && /^\d+/.test(item.id) && <span className="portfolio-card__number" aria-hidden="true">№{item.id.match(/^\d+/)?.[0]}</span>}
        </CatalogCard>)}
    </div>
    {!filtered.length && <p className="masters-hint">{items.length ? 'Работы не найдены.' : 'Работ пока нет.'}</p>}
    <dialog
      ref={dialog}
      className="master-dialog"
      aria-labelledby="portfolio-dialog-title"
      onClose={() => { setEditing(undefined); setFile(null); setConfirmClose(false); setError(''); }}
      onCancel={event => { event.preventDefault(); close(); }}
      onPointerDown={event => { backdrop.current = event.target === event.currentTarget; }}
      onClick={event => {
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (backdrop.current && event.target === event.currentTarget && (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)) close();
        backdrop.current = false;
      }}
    >
      {editing !== undefined && <>
        <div className={`master-dialog-header${editing ? ' master-dialog-header-edit' : ''}`}>
          <h2 id="portfolio-dialog-title">{editing ? 'Редактировать работу' : 'Новая работа'}</h2>
          {editing ? <div className="master-floating-actions">
            <button type="button" disabled={busy} onClick={close}>Закрыть</button>
            <button type="button" disabled={busy} onClick={() => void remove([editing.id])}>Удалить</button>
            <button type="submit" form="portfolio-form" disabled={busy}>Сохранить</button>
          </div> : <button type="button" className="master-dialog-close" aria-label="Закрыть" disabled={busy} onClick={close}>×</button>}
        </div>
        <form ref={form} id="portfolio-form" onSubmit={save} onInput={() => setDirty(true)}>
          {editorPhoto && <div className="photo-preview"><img src={editorPhoto} alt="Фото работы" /></div>}
          <div className="master-fields">
            <label>
              <span>{editing ? 'Заменить фотографию' : 'Фотография работы'}</span>
              <input type="file" accept={photoAccept} disabled={busy} onChange={event => setFile(event.target.files?.[0] || null)} />
            </label>
            <label><span className="master-field-label">Название работы</span><input name="title" placeholder="Название работы" defaultValue={editing?.title} maxLength={120} disabled={busy} /></label>
          </div>
          {error && <p className="master-save-error" role="alert">{error}</p>}
          {!editing && <button className="master-submit" type="submit" disabled={busy}>Сохранить работу</button>}
        </form>
      </>}
    </dialog>
    <SettleModal container={dialog.current} open={confirmClose} onClose={() => setConfirmClose(false)} title="Закрыть работу?" description="Сохранить изменения перед закрытием?">
      <button type="button" onClick={() => dialog.current?.close()}>Не сохранять</button>
      <button type="button" className="settle-modal__success" onClick={() => { setConfirmClose(false); requestAnimationFrame(() => form.current?.requestSubmit()); }}>Сохранить</button>
    </SettleModal>
  </section>;
}
