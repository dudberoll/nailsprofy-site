import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useReviewsApi } from './reviews-api.js';
import { useConfirmLeave } from './use-confirm-leave.js';
import './reviews-page.css';

const fields = (item) => ({ name: item?.name || '', text: item?.text || '', rating: String(Number(item?.rating ?? 5)) });

export default function ReviewsPage({ onEditorStateChange }) {
  const api = useReviewsApi();
  const apiRef = useRef(api); apiRef.current = api;
  const confirmLeave = useConfirmLeave();
  const [reviews, setReviews] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const dirty = !!form && JSON.stringify(form) !== JSON.stringify(fields(selected));
  useEffect(() => {
    let active = true;
    apiRef.current.listReviews().then(items => { if (active) setReviews(items); }).catch(() => { if (active) setError('Не удалось загрузить отзывы. Обновите страницу.'); });
    return () => { active = false; };
  }, []);
  const discard = useCallback(() => { setForm(fields(selected)); setError(''); setSaved(false); }, [selected]);
  const save = useCallback(async () => {
    if (!form || !form.name.trim() || !form.text.trim() || Number(form.rating) < 1 || Number(form.rating) > 5) { setError('Заполните имя, текст и оценку от 1 до 5.'); return false; }
    setSaving(true); setError(''); setSaved(false);
    try {
      const updated = await apiRef.current.saveReview(selected?.documentId, { ...form, rating: Number(form.rating) });
      setReviews(items => selected?.documentId ? items.map(item => item.documentId === updated.documentId ? updated : item) : [...items, updated]);
      setSelected(updated); setForm(fields(updated)); setSaved(true); return true;
    } catch { setError('Не удалось сохранить отзыв. Попробуйте ещё раз.'); return false; }
    finally { setSaving(false); }
  }, [form, selected]);
  useEffect(() => { onEditorStateChange?.({ dirty, saving, save, discard }); return () => onEditorStateChange?.(null); }, [dirty, saving, save, discard, onEditorStateChange]);
  async function select(item) {
    if (saving || !(await confirmLeave({ dirty, saving, save, discard }))) return;
    setSelected(item); setForm(item === null ? null : fields(item)); setError(''); setSaved(false);
  }
  return <section className="reviews-editor">
    <header><h1>Отзывы</h1><p>Выберите отзыв или добавьте новый. Изменения сохраняются как черновик.</p></header>
    {error && <p className="reviews-error" role="alert">{error}</p>}
    {!reviews && !error && <p role="status">Загружаем отзывы…</p>}
    {reviews && <div className="reviews-editor-layout"><div className="reviews-editor-list" aria-label="Отзывы">
      <button type="button" className="reviews-add" onClick={() => select({})} disabled={saving}>+ Добавить отзыв</button>
      {reviews.map(item => <button type="button" key={item.documentId} onClick={() => select(item)} disabled={saving} aria-pressed={selected?.documentId === item.documentId}><strong>{item.name}</strong><span>{item.rating} ★</span><small>{item.text}</small></button>)}
    </div>
    {form ? <form className="reviews-editor-form" onSubmit={e => { e.preventDefault(); save(); }}>
      <button type="button" className="reviews-back" onClick={() => select(null)} disabled={saving}>← Назад к отзывам</button>
      <h2>{selected?.documentId ? 'Редактировать отзыв' : 'Новый отзыв'}</h2>
      <label>Имя<input required value={form.name} disabled={saving} onChange={e => { setForm({ ...form, name: e.target.value }); setSaved(false); }} /></label>
      <label>Текст<textarea required rows="8" value={form.text} disabled={saving} onChange={e => { setForm({ ...form, text: e.target.value }); setSaved(false); }} /></label>
      <label>Оценка<select value={form.rating} disabled={saving} onChange={e => { setForm({ ...form, rating: e.target.value }); setSaved(false); }}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
      <div className="reviews-actions"><button type="submit" disabled={saving || (!dirty && !!selected?.documentId)}>{saving ? 'Сохраняем…' : 'Сохранить черновик'}</button>{dirty && <button type="button" onClick={discard} disabled={saving}>Отменить изменения</button>}{saved && <span role="status">Черновик сохранён</span>}</div>
    </form> : <p className="reviews-prompt">Выберите отзыв из списка</p>}</div>}
  </section>;
}
