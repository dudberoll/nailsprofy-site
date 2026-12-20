import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { readOriginal, saveOriginal } from './photo-originals';
import type { CropPosition } from './components/ui/PhotoCrop';
import { DynamicIslandNav } from './components/ui/DynamicIslandNav';
import { AgentChat } from './components/ui/AgentChat';
import { CircularOrbit } from './components/ui/CircularOrbit';
import { ActivityFeed } from './components/ui/DemoActivityFeed';
import { BlogPage } from './components/ui/DemoBlogPage';
import { ReviewsPage } from './components/ui/DemoReviewsPage';
import { DotField } from './components/ui/DotField';
import { Butterfly } from './components/ui/Butterfly';
import { FawnIcon } from './components/ui/FawnIcon';
import { AnimatedFileUpload } from './components/ui/animated-file-upload';
import { RevealCard } from './components/ui/RevealCard';
import masters from '../../../website/src/data/masters.json';

const photos = import.meta.glob('../../../website/public/images/masters/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
type DemoMaster = (typeof masters)[number] & { originalId?: string; originalSource?: string; crop?: CropPosition };
const visibleMasters = masters.filter(master => master.visible);

const labels: Record<string, string> = { home: 'Главная', masters: 'Мастера', blog: 'Блог', reviews: 'Отзывы', settings: 'Настройки' };
function greeting(hour: number) {
  if (hour < 6) return 'Доброй ночи';
  if (hour < 12) return 'Доброе утро';
  if (hour < 18) return 'Добрый день';
  return 'Добрый вечер';
}
function HomeDemo() {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const update = () => setHour(new Date().getHours());
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, []);
  const [active, setActive] = useState(() => window.location.hash === '#agent' ? 'agent' : window.location.hash === '#insta' ? 'insta' : 'home');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => { try { return localStorage.getItem('nailsprofi-demo-theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } });
  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('nailsprofi-demo-theme', next); } catch { /* Theme still works for this session. */ }
  }
  const [navNotice, setNavNotice] = useState('');
  const [openExample, setOpenExample] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteError, setDeleteError] = useState('');
  const backdropPressed = useRef(false);
  const addDialog = useRef<HTMLDialogElement>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DemoMaster | null>(null);
  const [photo, setPhoto] = useState('');
  const [original, setOriginal] = useState<File | null>(null);
  const [originalId, setOriginalId] = useState('');
  const [crop, setCrop] = useState<CropPosition | undefined>();
  const [originalUrl, setOriginalUrl] = useState('');
  const [loadingOriginal, setLoadingOriginal] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!dialogOpen || !editing?.originalId) { setOriginalUrl(''); setLoadingOriginal(false); return; }
    let active = true; let url = '';
    setLoadingOriginal(true);
    readOriginal(editing.originalId).then(blob => { if (!active) return; if (!blob) throw Error(); url = URL.createObjectURL(blob); setOriginalUrl(url); }).catch(() => { if (active) setSaveError('Не удалось открыть исходную фотографию. Выберите фото заново.'); }).finally(() => { if (active) setLoadingOriginal(false); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [dialogOpen, editing]);
  const [saveError, setSaveError] = useState('');
  const [addedMasters, setAddedMasters] = useState<DemoMaster[]>(() => { try { return JSON.parse(localStorage.getItem('nailsprofi-demo-masters') || '[]'); } catch { return []; } });
  const allMasters = [...visibleMasters.map(master => addedMasters.find(item => item.id === master.id) || master), ...addedMasters.filter(item => !visibleMasters.some(master => master.id === item.id))].filter(master => master.visible);
  async function saveMaster(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') || '').trim();
    const level = String(form.get('level') || '').trim();
    const experience = String(form.get('experience') || '').trim();
    const text = String(form.get('text') || '').trim();
    if (!title || !level || !text || !photo) { setSaveError('Добавьте фотографию, имя, специализацию и описание.'); return; }
    if (saving || loadingOriginal || (editing?.originalId && !originalUrl && !original)) return;
    setSaving(true);
    try {
      const savedOriginalId = original ? crypto.randomUUID() : originalId;
      if (original) await saveOriginal(savedOriginalId, original);
      const next = [...addedMasters.filter(item => item.id !== editing?.id), { id: editing?.id || crypto.randomUUID(), title, level, experience, text, photo, visible: true, originalId: savedOriginalId || undefined, originalSource: savedOriginalId ? undefined : (editing?.originalSource || (editing?.photo.startsWith('/images/') ? editing.photo : undefined)), crop }];
      localStorage.setItem('nailsprofi-demo-masters', JSON.stringify(next));
      setAddedMasters(next); setPhoto(''); setSaveError(''); addDialog.current?.close();
    } catch { setSaveError('Не удалось сохранить мастера в браузере. Проверьте доступное место.'); } finally { setSaving(false); }
  }
  function deleteMaster() {
    if (!editing || saving || !window.confirm(`Удалить мастера «${editing.title}» из прототипа?`)) return;
    const next = [...addedMasters.filter(item => item.id !== editing.id), { ...editing, visible: false }];
    try { localStorage.setItem('nailsprofi-demo-masters', JSON.stringify(next)); setAddedMasters(next); addDialog.current?.close(); }
    catch { setSaveError('Не удалось удалить мастера в браузере.'); }
  }
  function deleteSelected() {
    if (!selectedIds.length || !window.confirm(`Удалить выбранных мастеров (${selectedIds.length}) из прототипа?`)) return;
    const next = [...addedMasters.filter(item => !selectedIds.includes(item.id)), ...allMasters.filter(master => selectedIds.includes(master.id)).map(master => ({ ...master, visible: false }))];
    try {
      localStorage.setItem('nailsprofi-demo-masters', JSON.stringify(next));
      setAddedMasters(next); setSelectedIds([]); setSelecting(false); setDeleteError('');
    } catch { setDeleteError('Не удалось удалить мастеров в браузере.'); }
  }
  return <div className={`admin-workspace ${theme}`}>
    <DynamicIslandNav theme={theme} onToggleTheme={toggleTheme} active={active} onNavigate={id => {
      if (id === 'agent' || id === 'insta' || window.location.hash === '#agent' || window.location.hash === '#insta') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search + (id === 'agent' || id === 'insta' ? `#${id}` : ''));
      }
      setActive(id); setOpenExample(false); setNavNotice(''); setSelecting(false); setSelectedIds([]); setDeleteError(''); }} onPlaceholder={setNavNotice} />
    <main className="admin-content"><AgentChat active={active === 'agent'} theme={theme} />{navNotice && <p className="island-notice" role="status">{navNotice}</p>}{active === 'insta' ? <CircularOrbit /> : active === 'home' ? <section className="welcome" aria-label="Приветствие"><div className="welcome-heading"><div className="welcome-butterfly butterfly-view"><Butterfly variant="lines" behavior="glide" size={150} colors={["#f1799e", "#c78cdd", "#88b8ee"]} ariaLabel="Бабочка" /></div><div className="welcome-copy"><h1>{greeting(hour)}, Татьяна.</h1><p>Сегодня в расписании ничего срочного —<br /> можно спокойно заняться контентом и сайтом.</p></div></div><div className="quick-actions" aria-label="Быстрые действия">{[{ id: 'masters', title: 'Мастера', detail: 'Перейти к мастерам' }, { id: 'blog', title: 'Блог', detail: 'Перейти к статьям' }, { id: 'reviews', title: 'Отзывы', detail: 'Перейти к отзывам' }].map(action => <button key={action.id} className="quick-action" onClick={() => setActive(action.id)}><RevealCard revealContent={<span>{action.detail} →</span>}><DotField variant="shortcut" /><span className="quick-title">{action.title}</span></RevealCard></button>)}</div><ActivityFeed onOpen={category => {
      setNavNotice(''); setOpenExample(true);
      if (category === 'М') {
        const master = allMasters[Math.floor(Math.random() * allMasters.length)];
        setActive('masters');
        if (master) { setEditing(master); setOriginal(null); setOriginalId(master.originalId || ''); setCrop(master.crop); setPhoto(master.photo); setSaveError(''); setDialogOpen(true); addDialog.current?.showModal(); }
      } else if (category === 'Б') setActive('blog');
      else if (category === 'О') setActive('reviews');
    }} events={[{ id: '1', type: 'blog', title: 'Статья', description: 'Обновлён текст статьи', details: 'Пример: изменены заголовок и вступление; черновик ожидает проверки.', status: 'Черновик', time: 'Сегодня, 14:30' }, { id: '2', type: 'masters', title: 'Профиль мастера', description: 'Обновлена информация', details: 'Пример: в профиле обновлены специализация и описание опыта.', status: 'Опубликовано', time: 'Вчера, 11:20' }, { id: '3', type: 'reviews', title: 'Отзыв', description: 'Добавлен отзыв', details: 'Пример: отзыв клиента о посещении салона добавлен в раздел отзывов.', status: 'Опубликовано', time: 'Вчера, 09:15' }]} /></section> : active === 'masters' ? <section className="masters-page"><div className="masters-heading"><div className="masters-title"><FawnIcon /><div><h1>Мастера</h1><p>{allMasters.length} мастеров</p></div></div><div className="masters-actions">{selecting && <button type="button" className="masters-cancel" onClick={() => { setSelecting(false); setSelectedIds([]); setDeleteError(''); }}>Отмена</button>}<button type="button" className="masters-delete" onClick={() => selecting ? deleteSelected() : setSelecting(true)} disabled={selecting && !selectedIds.length}>Удалить{selectedIds.length > 0 && ` (${selectedIds.length})`}</button><button type="button" className="masters-add" onClick={() => { setSelecting(false); setSelectedIds([]); setDeleteError(''); setEditing(null); setOriginal(null); setOriginalId(''); setCrop(undefined); setPhoto(''); setSaveError(''); setDialogOpen(true); addDialog.current?.showModal(); }}>Добавить</button></div></div>{deleteError && <p className="masters-delete-error" role="alert">{deleteError}</p>}<div className="masters-grid">{allMasters.map(master => <button type="button" className={`master-card-button${selecting && selectedIds.includes(master.id) ? " is-selected" : ""}`} key={master.id} aria-pressed={selecting ? selectedIds.includes(master.id) : undefined} onClick={() => { if (selecting) { setSelectedIds(ids => ids.includes(master.id) ? ids.filter(id => id !== master.id) : [...ids, master.id]); return; } setEditing(master); setOriginal(null); setOriginalId(master.originalId || ''); setCrop(master.crop); setPhoto(master.photo); setSaveError(''); setDialogOpen(true); addDialog.current?.showModal(); }}><RevealCard variant="catalog"><img src={photos[`../../../website/public${master.photo}`] || master.photo} alt={master.title} /><div className="master-card-copy"><h2>{master.title}</h2><p className="master-card-meta">{master.level}</p>{master.experience && <p className="master-card-meta">Опыт работы — {master.experience}</p>}<p>{master.text}</p></div></RevealCard></button>)}</div></section> : active === 'blog' ? <BlogPage openExample={openExample} /> : active === 'reviews' ? <ReviewsPage openExample={openExample} /> : active === 'settings' ? <h1>{labels[active]}</h1> : null}<dialog ref={addDialog} className="master-dialog" aria-labelledby="new-master-title" onPointerDown={event => { const rect = event.currentTarget.getBoundingClientRect(); backdropPressed.current = event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom); }} onClick={event => { const rect = event.currentTarget.getBoundingClientRect(); if (backdropPressed.current && event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) event.currentTarget.close(); backdropPressed.current = false; }} onClose={() => setDialogOpen(false)}><div className={`master-dialog-header${editing ? " master-dialog-header-edit" : ""}`}><div><h2 id="new-master-title">{editing ? 'Редактировать мастера' : 'Новый мастер'}</h2>{!editing && <p>Фотография и информация о мастере</p>}</div>{editing ? <div className="master-floating-actions"><button type="button" onClick={deleteMaster} disabled={saving}>Удалить</button><button type="submit" form="master-form" disabled={saving || loadingOriginal}>Сохранить</button></div> : <button type="button" className="master-dialog-close" aria-label="Закрыть" onClick={() => addDialog.current?.close()}>×</button>}</div>{dialogOpen && <form id="master-form" className="master-dialog-content" onSubmit={saveMaster}>{!loadingOriginal && <AnimatedFileUpload multiple={false} accept="image/jpeg,image/png,image/webp" dropTitle="Перетащите фотографию сюда" dropSubtitle="или выберите на устройстве · JPG, PNG, WebP" uploadHandler={async () => {}} onPhotoChange={setPhoto} onOriginalChange={file => { setOriginal(file); setOriginalId(''); setCrop(undefined); }} onCropPosition={setCrop} initialCrop={editing?.crop} initialPhoto={editing ? (originalUrl || photos[`../../../website/public${editing.originalSource || editing.photo}`] || editing.originalSource || editing.photo) : undefined} />}{loadingOriginal && <p role="status">Загружаем фотографию…</p>}<div className="master-fields"><label><span className="master-field-label">Имя мастера</span><input type="text" placeholder="Имя мастера" name="title" defaultValue={editing?.title} autoComplete="name" /></label><label><span className="master-field-label">Специализация</span><input type="text" placeholder="Специализация" name="level" defaultValue={editing?.level} /></label><label><span className="master-field-label">Опыт</span><input type="text" placeholder="Опыт" name="experience" defaultValue={editing?.experience} /></label><label className="master-description"><span className="master-field-label">Описание</span><textarea rows={4} placeholder="Описание" name="text" defaultValue={editing?.text} /></label></div>{saveError && <p className="master-save-error" role="alert">{saveError}</p>}{!editing && <><button className="master-submit" type="submit" disabled={saving || loadingOriginal}>Сохранить мастера</button><p className="master-save-note">Сохраняется только в этом браузере.</p></>}</form>}</dialog></main>
  </div>;
}
createRoot(document.getElementById('home-demo')!).render(<HomeDemo />);
