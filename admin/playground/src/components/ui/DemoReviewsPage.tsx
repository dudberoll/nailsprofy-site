import React, { useEffect, useRef, useState } from 'react';
import reviews from '../../../../../website/src/data/reviews.json';
import { Popover } from 'radix-ui';
import { ChevronDown } from 'lucide-react';
import { JellyfishIcon } from './JellyfishIcon';
import { RevealCard } from './RevealCard';
import { SettleModal } from './SettleModal';
import './ReviewsPage.css';
import './CatalogGrid.css';

type Review = (typeof reviews)[number];
type Changes = { items: Review[]; deleted: string[] };
const key = 'nailsprofi-demo-reviews';
const empty: Changes = { items: [], deleted: [] };

export function ReviewsPage({ openExample = false }: { openExample?: boolean }) {
  const [changes, setChanges] = useState<Changes>(() => { try { const value = JSON.parse(localStorage.getItem(key) || 'null'); return Array.isArray(value?.items) && Array.isArray(value?.deleted) ? value : empty; } catch { return empty; } });
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Review | null>(null);
  const [creating, setCreating] = useState(false);
  const [rating, setRating] = useState('5');
  const [formVersion, setFormVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const backdropPressed = useRef(false);
  const all = [...reviews.map(item => changes.items.find(saved => saved.id === item.id) || item), ...changes.items.filter(item => !reviews.some(original => original.id === item.id))].filter(item => !changes.deleted.includes(item.id));
  const filtered = all.filter(item => `${item.name} ${item.text}`.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')));
  function persist(next: Changes) { try { localStorage.setItem(key, JSON.stringify(next)); setChanges(next); setError(''); return true; } catch { setError('Не удалось сохранить изменения в браузере.'); return false; } }
  function open(item: Review | null) {
    setEditing(item);
    setCreating(!item);
    setRating(item ? String(Number(item.rating)) : '5');
    setFormVersion(version => version + 1);
    setDirty(false);
    setError('');
    dialog.current?.showModal();
  }
  useEffect(() => { if (openExample && all.length) open(all[Math.floor(Math.random() * all.length)]); }, []);
  function close() { if (dirty) setConfirmClose(true); else dialog.current?.close(); }
  function remove(ids: string[]) {
    if (!ids.length || !window.confirm(`Удалить отзывов: ${ids.length} из прототипа?`)) return;
    if (persist({ items: changes.items.filter(item => !ids.includes(item.id)), deleted: [...new Set([...changes.deleted, ...ids])] })) { setSelected([]); setSelecting(false); dialog.current?.close(); }
  }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') || '').trim(); const text = String(data.get('text') || '').trim(); const rating = String(data.get('rating') || '');
    if (!name || !text || ![1, 2, 3, 4, 5].includes(Number(rating))) { setError('Укажите имя, текст и оценку от 1 до 5.'); return; }
    const item = { id: editing?.id || crypto.randomUUID(), name, text, rating };
    if (persist({ ...changes, items: [...changes.items.filter(saved => saved.id !== item.id), item] })) dialog.current?.close();
  }
  return <section className="masters-page reviews-page">
    <div className="masters-heading"><div className="masters-title"><JellyfishIcon /><div><h1>Отзывы</h1><p>Отзывов: {all.length}</p><p>Отзывы обновлены в репозитории: 13 ноября 2026</p></div></div><div className="masters-actions">{selecting && <button type="button" className="masters-cancel" onClick={() => { setSelecting(false); setSelected([]); }}>Отмена</button>}<button type="button" className="masters-delete" disabled={selecting && !selected.length} onClick={() => selecting ? remove(selected) : setSelecting(true)}>Удалить{selected.length > 0 && ` (${selected.length})`}</button><button type="button" className="masters-add" onClick={() => { setSelecting(false); setSelected([]); open(null); }}>Добавить</button></div></div>
    {error && !dialog.current?.open && <p className="masters-delete-error" role="alert">{error}</p>}
    <div className="blog-editor__tools"><input type="search" aria-label="Поиск отзывов" placeholder="Поиск отзывов" value={search} onChange={event => { setSearch(event.target.value); setSelected([]); setSelecting(false); }} /></div>
    <div className="masters-grid catalog-grid">{filtered.map(item => <button type="button" key={item.id} className={`master-card-button${selected.includes(item.id) ? ' is-selected' : ''}`} aria-pressed={selecting ? selected.includes(item.id) : undefined} onClick={() => selecting ? setSelected(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id]) : open(item)}><RevealCard variant="catalog"><div className="master-card-copy"><h2>{item.name}</h2><p className="master-card-meta">{item.rating} ★</p><p className="reviews-card-text">{item.text}</p></div></RevealCard></button>)}</div>
    {!filtered.length && <p className="masters-hint">{all.length ? 'Отзывы не найдены.' : 'Отзывов пока нет.'}</p>}
    <dialog ref={dialog} className="master-dialog" aria-labelledby="review-dialog-title" onCancel={event => { event.preventDefault(); close(); }} onPointerDown={event => { const rect = event.currentTarget.getBoundingClientRect(); backdropPressed.current = event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom); }} onClick={event => { const rect = event.currentTarget.getBoundingClientRect(); if (backdropPressed.current && event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) close(); backdropPressed.current = false; }}><div className={`master-dialog-header${!creating ? ' master-dialog-header-edit' : ''}`}><div><h2 id="review-dialog-title">{creating ? 'Новый отзыв' : 'Редактировать отзыв'}</h2>{creating && <p>Информация об отзыве</p>}</div>{creating ? <button type="button" className="master-dialog-close" aria-label="Закрыть" onClick={close}>×</button> : <div className="master-floating-actions"><button type="button" onClick={close}>Закрыть</button><button type="button" onClick={() => editing && remove([editing.id])}>Удалить</button><button type="submit" form="review-form">Сохранить</button></div>}</div>
      <form id="review-form" onSubmit={save} onInput={() => setDirty(true)} key={formVersion}><div className="master-fields"><label><span className="master-field-label">Имя</span><input name="name" placeholder="Имя" defaultValue={editing?.name} required /></label><div className="reviews-rating"><span id="reviews-rating-label" className="master-field-label">Оценка</span><input type="hidden" name="rating" value={rating} /><Popover.Root><Popover.Trigger asChild><button type="button" className="reviews-rating-trigger" aria-labelledby="reviews-rating-label reviews-rating-value"><span id="reviews-rating-value">{rating} ★</span><ChevronDown size={16} /></button></Popover.Trigger><Popover.Content className="blog-category-popover" sideOffset={8} align="start" aria-label="Выбор оценки">{[5, 4, 3, 2, 1].map(n => <Popover.Close asChild key={n}><button type="button" aria-pressed={rating === String(n)} onClick={() => { setRating(String(n)); setDirty(dirty || rating !== String(n)); }}>{n} ★</button></Popover.Close>)}</Popover.Content></Popover.Root></div><label><span className="master-field-label">Текст отзыва</span><textarea name="text" placeholder="Текст отзыва" rows={8} defaultValue={editing?.text} required /></label></div>{error && <p className="master-save-error" role="alert">{error}</p>}{creating && <><button className="master-submit" type="submit">Сохранить отзыв</button><p className="master-save-note">Сохраняется только в этом браузере.</p></>}</form>
    </dialog>
    <SettleModal container={dialog.current?.open ? dialog.current : undefined} open={confirmClose} onClose={() => setConfirmClose(false)} title="Закрыть отзыв?" description="Сохранить изменения перед закрытием?">
      <button type="button" onClick={() => { setConfirmClose(false); dialog.current?.close(); }}>Не сохранять</button>
      <button type="button" className="settle-modal__success" onClick={() => { setConfirmClose(false); requestAnimationFrame(() => dialog.current?.querySelector<HTMLFormElement>('#review-form')?.requestSubmit()); }}>Сохранить</button>
    </SettleModal>
  </section>;
}
