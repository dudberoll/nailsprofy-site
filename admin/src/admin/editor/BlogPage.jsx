import React, { useEffect, useRef, useState } from 'react';
import { useBlogApi } from './blog-api.js';
import { useConfirmLeave } from './use-confirm-leave.js';
import ArticleEditor from './ArticleEditor.jsx';
import './blog-page.css';

const categories = ['Маникюр', 'Советы', 'Педикюр', 'Волосы', 'Брови'];
const fields = item => ({ title: item.title || '', text: item.text || '', category: item.category || categories[0], body: Array.isArray(item.body) ? [...item.body] : [''] });

export default function BlogPage({ onEditorStateChange }) {
  const api = useBlogApi(); const apiRef = useRef(api); apiRef.current = api;
  const openRequest = useRef(0);
  const confirmLeave = useConfirmLeave();
  const [search, setSearch] = useState(''); const [page, setPage] = useState(1);
  const [list, setList] = useState(null); const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(null); const [saving, setSaving] = useState(false);
  const [error, setError] = useState(''); const [saved, setSaved] = useState(false);
  const [revision, setRevision] = useState(0);
  const [editorVersion, setEditorVersion] = useState(0);
  const dirty = !!selected && JSON.stringify(form) !== JSON.stringify(fields(selected));
  useEffect(() => {
    let active = true;
    apiRef.current.list(search, page).then(result => { if (active) setList(result); }).catch(() => { if (active) setError('Не удалось загрузить статьи.'); });
    return () => { active = false; };
  }, [search, page, revision]);
  function discard() { if (selected) setForm(fields(selected)); setEditorVersion(n => n + 1); setError(''); setSaved(false); }
  async function save() {
    if (!selected || saving || !form.title.trim()) { setError('Укажите заголовок статьи.'); return false; }
    if (!dirty && selected.documentId) return true;
    setSaving(true); setError(''); setSaved(false);
    try {
      const item = await apiRef.current.save(selected.documentId, form);
      setSelected(item); setForm(fields(item)); setSaved(true); setRevision(n => n + 1); return true;
    } catch { setError('Не удалось сохранить черновик. Попробуйте ещё раз.'); return false; }
    finally { setSaving(false); }
  }
  useEffect(() => { onEditorStateChange?.({ dirty, saving, save, discard }); }, [dirty, saving, selected, form, onEditorStateChange]);
  useEffect(() => () => onEditorStateChange?.(null), [onEditorStateChange]);
  async function open(id) {
    const request = ++openRequest.current;
    if (saving || !await confirmLeave({ dirty, saving, save, discard })) return;
    if (request !== openRequest.current) return;
    setError(''); setSaved(false);
    if (!id) { setSelected(null); setForm(null); return; }
    if (id === 'new') { const item = fields({}); setSelected(item); setForm(fields(item)); return; }
    try { const item = await apiRef.current.read(id); if (request === openRequest.current) { setSelected(item); setForm(fields(item)); } }
    catch { if (request === openRequest.current) setError('Не удалось открыть статью.'); }
  }
  const change = (key, value) => { setForm({ ...form, [key]: value }); setSaved(false); };
  return <section className="blog-page">
    {error && <p role="alert" className="blog-error">{error}</p>}
    {!selected ? <><header><h1>Статьи</h1><p>Статьи и черновики</p></header><div className="blog-toolbar"><label>Поиск статей<input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label><button type="button" onClick={() => open('new')}>Новая статья</button></div>
      {!list ? <p role="status">Загружаем статьи…</p> : <><div className="blog-list">{list.results.map(item => <button type="button" key={item.documentId} onClick={() => open(item.documentId)}><strong>{item.title}</strong><span>{item.category}</span></button>)}</div>{!list.results.length && <p>Статьи не найдены.</p>}<div className="blog-pagination"><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Назад</button><span>Страница {page} из {Math.max(1, list.pagination.pageCount)}</span><button type="button" disabled={page >= list.pagination.pageCount} onClick={() => setPage(page + 1)}>Далее</button></div></>}
    </> : <ArticleEditor key={`${selected.documentId || 'new'}-${editorVersion}`} item={selected} form={form} saving={saving} dirty={dirty} saved={saved} onChange={change} onBack={() => open(null)} onDiscard={discard} onSubmit={save} />}
  </section>;
}
