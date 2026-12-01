import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useLocation } from 'react-router-dom';
import BlogPage from './BlogPage.jsx';
import MastersPage from './MastersPage.jsx';
import ReviewsPage from './ReviewsPage.jsx';
import ConfirmLeaveDialog from './ConfirmLeaveDialog.jsx';
import { useConfirmLeave } from './use-confirm-leave.js';
import './editor-shell.css';

const sections = [
  { id: 'blog', label: 'Статьи', icon: '≡', Page: BlogPage },
  { id: 'reviews', label: 'Отзывы', icon: '☆', Page: ReviewsPage },
  { id: 'masters', label: 'Мастера', icon: '◉', Page: MastersPage },
];
const links = [{ id: 'home', label: 'Главная', icon: '⌂' }, ...sections];

export default function EditorApp() {
  const root = useRef(null);

  useEffect(() => {
    // The editor covers Strapi's chrome; make every covered sibling unfocusable.
    const changed = [];
    for (let node = root.current; node && node.parentElement; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling !== node && !sibling.inert) { sibling.inert = true; changed.push(sibling); }
      }
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { changed.forEach((node) => { node.inert = false; }); document.body.style.overflow = previousOverflow; };
  }, []);

  return <div className="np-editor" ref={root}>
    <ConfirmLeaveDialog><EditorWorkspace /></ConfirmLeaveDialog>
  </div>;
}

function EditorWorkspace() {
  const location = useLocation();
  const section = sections.find(({ id }) => location.hash === `#${id}`);
  const page = section?.id ?? 'home';
  const Page = section?.Page;
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const workspace = useRef(null);
  const menuButton = useRef(null);
  const dialog = useRef(null);
  const editor = useRef(null);
  const updateEditor = useCallback((next) => { editor.current = next; }, []);
  const confirmLeave = useConfirmLeave();
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    Boolean(editor.current?.dirty || editor.current?.saving) &&
    (currentLocation.pathname !== nextLocation.pathname || currentLocation.hash !== nextLocation.hash),
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    let active = true;
    confirmLeave(editor.current).then((leave) => {
      if (!active) return;
      if (leave) blocker.proceed();
      else blocker.reset();
    });
    return () => { active = false; };
  }, [blocker, confirmLeave]);

  useEffect(() => {
    function beforeUnload(event) {
      if (editor.current?.dirty || editor.current?.saving) {
        event.preventDefault();
        event.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);

  useEffect(() => { workspace.current.scrollTop = 0; }, [page]);

  useEffect(() => {
    if (menuOpen) dialog.current?.showModal();
    else if (dialog.current?.open) { dialog.current.close(); menuButton.current?.focus(); }
  }, [menuOpen]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 701px)');
    const closeOnDesktop = (event) => { if (event.matches) setMenuOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  const navigation = (mobile = false) => <>
    <div className="np-brand"><span className="np-brand-mark">N</span>{(!collapsed || mobile) && <span>NailsProfi<small>Редактор сайта</small></span>}</div>
    <nav aria-label="Разделы редактора" className="np-nav">
      {links.map(({ id, label, icon }) => <Link key={id} to={{ hash: `#${id}` }} aria-current={page === id ? 'page' : undefined} title={collapsed && !mobile ? label : undefined} onClick={() => setMenuOpen(false)}><span aria-hidden="true" className="np-nav-icon">{icon}</span>{(!collapsed || mobile) && label}</Link>)}
    </nav>
    <Link className="np-strapi" to="/" onClick={() => setMenuOpen(false)}>{(!collapsed || mobile) ? '← Открыть Strapi' : '←'}<span className="np-sr-only"> {!collapsed || mobile ? '' : 'Открыть Strapi'}</span></Link>
  </>;

  return <>
    <aside className={'np-sidebar' + (collapsed ? ' is-collapsed' : '')}>
      {navigation()}
      <button className="np-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Развернуть меню' : 'Свернуть меню'} aria-expanded={!collapsed}>{collapsed ? '›' : '‹'}</button>
    </aside>
    <div className="np-workspace" ref={workspace}>
      <header className="np-mobile-header"><button ref={menuButton} onClick={() => setMenuOpen(true)} aria-label="Открыть меню" aria-haspopup="dialog" aria-expanded={menuOpen}>☰</button><strong>NailsProfi</strong></header>
      <div className="np-breadcrumb">Рабочее пространство <span aria-hidden="true">›</span> <strong>{section?.label ?? 'Главная'}</strong></div>
      <main className="np-content">
        {Page ? <Page onEditorStateChange={updateEditor} /> : <div className="np-home">
          <h1>Главная</h1>
          <p className="np-home-description">Управляйте содержимым сайта в одном месте.</p>
          <div className="np-home-links">
            {sections.map(({ id, label }) => <Link className="np-home-link" key={id} to={{ hash: `#${id}` }}>
              <strong>{label}</strong><span aria-hidden="true">→</span>
            </Link>)}
          </div>
        </div>}
      </main>
    </div>
    <dialog className="np-mobile-menu" ref={dialog} onCancel={(event) => { event.preventDefault(); setMenuOpen(false); }} onClick={(event) => { if (event.target === dialog.current) setMenuOpen(false); }} aria-label="Меню редактора"><div className="np-mobile-panel"><button className="np-close" onClick={() => setMenuOpen(false)} aria-label="Закрыть меню">×</button>{navigation(true)}</div></dialog>
  </>;
}
