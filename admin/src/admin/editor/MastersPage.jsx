import React, { useEffect, useRef, useState } from 'react';
import { useMastersApi } from './masters-api.js';
import { useConfirmLeave } from './use-confirm-leave.js';
import './masters-page.css';

const fields = (master) => ({ title: master.title || '', experience: master.experience || '', text: master.text || '' });

export default function MastersPage({ onEditorStateChange }) {
  const api = useMastersApi();
  const confirmLeave = useConfirmLeave();
  const apiRef = useRef(api);
  const formHeading = useRef(null);
  const previewFrame = useRef(null);
  const previewDialog = useRef(null);
  apiRef.current = api;
  const [masters, setMasters] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sitePreview, setSitePreview] = useState(null);
  const [previewStatus, setPreviewStatus] = useState('');
  const dirty = !!selected && (!!file || JSON.stringify(form) !== JSON.stringify(fields(selected)));

  useEffect(() => {
    let active = true;
    apiRef.current.listMasters().then((result) => { if (active) setMasters(result); }).catch(() => { if (active) setError('Не удалось загрузить мастеров. Попробуйте обновить страницу.'); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (selected && window.matchMedia('(max-width: 700px)').matches && formHeading.current) {
      formHeading.current.focus({ preventScroll: true });
      formHeading.current.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [selected?.documentId]);

  function discard() {
    if (selected) setForm(fields(selected));
    setFile(null); setError(''); setSaved(false);
  }
  async function save() {
    if (!selected || saving || !form.title.trim() || !form.text.trim()) return false;
    if (!dirty) return true;
    setSaving(true); setError(''); setSaved(false);
    try {
      const updated = await apiRef.current.saveMaster(selected.documentId, form, file || undefined);
      setMasters((items) => items.map((item) => item.documentId === updated.documentId ? updated : item));
      setSelected(updated); setForm(fields(updated)); setFile(null); setSaved(true);
      return true;
    } catch (err) {
      setError(err.message?.startsWith('Выберите фото') ? err.message : 'Не удалось сохранить изменения. Попробуйте ещё раз.');
      return false;
    } finally { setSaving(false); }
  }
  useEffect(() => {
    onEditorStateChange?.({ dirty, saving, save, discard });
  }, [dirty, saving, selected, form, file, onEditorStateChange]);

  useEffect(() => () => onEditorStateChange?.(null), [onEditorStateChange]);

  useEffect(() => {
    if (!sitePreview) return;
    previewDialog.current?.showModal();
    const origin = `http://${location.hostname}:4322`;
    let timer = window.setTimeout(() => setPreviewStatus('Предпросмотр недоступен. Проверьте, что локальный сервер сайта запущен.'), 10000);
    function receive(event) {
      if (event.origin !== origin || event.source !== previewFrame.current?.contentWindow) return;
      if (event.data?.type === 'nails-preview-ready') {
        event.source.postMessage({ type: 'nails-master-preview', master: sitePreview }, origin);
      } else if (event.data?.type === 'nails-preview-applied') {
        window.clearTimeout(timer); setPreviewStatus('');
      } else if (event.data?.type === 'nails-preview-missing') {
        window.clearTimeout(timer); setPreviewStatus('Этот мастер отсутствует в данных сайта.');
      }
    }
    window.addEventListener('message', receive);
    return () => { window.clearTimeout(timer); window.removeEventListener('message', receive); };
  }, [sitePreview]);
  async function openSitePreview() {
    if (dirty || saving || !selected) return;
    setError('');
    try {
      const master = await apiRef.current.readMaster(selected.documentId);
      if (!['127.0.0.1', 'localhost'].includes(location.hostname) || location.protocol !== 'http:' || !/^\/uploads\/[a-zA-Z0-9_.-]+$/.test(master.photo?.url || '')) throw Error();
      setPreviewStatus('Загружаем предпросмотр…');
      setSitePreview({ stableId: master.stableId, title: master.title, level: master.level, text: master.text, experience: master.experience, visible: master.visible, photo: master.photo.url });
    } catch { setError('Не удалось открыть предпросмотр сохранённого черновика.'); }
  }
  function navigate(master) {
    setSelected(master); setForm(master ? fields(master) : null); setFile(null); setError(''); setSaved(false);
  }
  async function select(master) {
    if (selected?.documentId === master?.documentId || saving) return;
    if (!await confirmLeave({ dirty, saving, save, discard })) return;
    navigate(master);
  }
  return <section className="masters-page">
    <header className="masters-heading"><h1>Мастера</h1><p>Выберите мастера, чтобы изменить информацию и фотографию.</p></header>
    {error && <p className="masters-message masters-error" role="alert">{error}</p>}
    {!masters && !error && <p className="masters-message" role="status">Загружаем мастеров…</p>}
    {masters && masters.length === 0 && <p className="masters-message">Мастеров пока нет.</p>}
    {masters?.length > 0 && <div className="masters-layout">
      <div className="masters-list" aria-label="Выберите мастера">{masters.map((master) => <button type="button" key={master.documentId} className={`masters-card ${selected?.documentId === master.documentId ? 'is-selected' : ''}`} onClick={() => select(master)} aria-pressed={selected?.documentId === master.documentId} disabled={saving}>
        {master.photo?.url ? <img src={master.photo.url} alt="" /> : <span className="masters-card-placeholder" aria-hidden="true" />}
        <span><strong>{master.title}</strong>{master.experience && <small>{master.experience}</small>}</span>
      </button>)}</div>
      {selected ? <form className="masters-form" onSubmit={(event) => { event.preventDefault(); save(); }}>
        <button type="button" className="masters-secondary" onClick={() => select(null)} disabled={saving}>Назад к мастерам</button>
        <h2 ref={formHeading} tabIndex={-1}>{selected.title}</h2>
        <label>Имя<input required value={form.title} onChange={(e) => { setForm({ ...form, title: e.target.value }); setSaved(false); }} disabled={saving} /></label>
        <label>Опыт<input value={form.experience} onChange={(e) => { setForm({ ...form, experience: e.target.value }); setSaved(false); }} disabled={saving} /></label>
        <label>Описание<textarea required rows="6" value={form.text} onChange={(e) => { setForm({ ...form, text: e.target.value }); setSaved(false); }} disabled={saving} /></label>
        <div className="masters-photo"><span className="masters-label">Фото</span>{(preview || selected.photo?.url) ? <img src={preview || selected.photo.url} alt="Предпросмотр фотографии мастера" /> : <p>Фотография не выбрана</p>}<label className="masters-upload">{file ? 'Выбрать другое фото' : 'Заменить фото'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={(e) => { setFile(e.target.files?.[0] || null); setSaved(false); }} /></label>{file && <span className="masters-file">{file.name}</span>}</div>
        <div><button type="button" className="masters-secondary" disabled={dirty || saving} onClick={openSitePreview}>Посмотреть на сайте</button>{dirty && <p>Сохраните изменения, чтобы посмотреть их на сайте.</p>}</div>
        <div className="masters-actions"><button className="masters-save" type="submit" disabled={saving || !dirty}>{saving ? 'Сохраняем…' : 'Сохранить черновик'}</button><button type="button" className="masters-secondary" disabled={!dirty || saving} onClick={discard}>Отменить изменения</button>{saved && <span role="status">Черновик сохранён</span>}</div>
      </form> : <div className="masters-prompt">Выберите мастера из списка</div>}
    </div>}
    {sitePreview && <dialog ref={previewDialog} className="masters-preview-overlay" aria-label="Предпросмотр сайта" onClose={() => setSitePreview(null)}><div className="masters-preview-panel"><div className="masters-actions"><strong>Предпросмотр сохранённого черновика</strong><button className="masters-secondary" type="button" onClick={() => previewDialog.current?.close()}>Закрыть</button></div>{previewStatus && <p role="status">{previewStatus}</p>}<iframe sandbox="allow-scripts allow-same-origin" ref={previewFrame} title="Главная страница сайта" src={`http://${location.hostname}:4322/`} onLoad={() => previewFrame.current?.contentWindow?.postMessage({ type: 'nails-preview-ping' }, `http://${location.hostname}:4322`)} /></div></dialog>}
  </section>;
}
