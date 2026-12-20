import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DynamicIslandNav } from './components/ui/DynamicIslandNav';
import { AgentChat } from './components/ui/AgentChat';
import { CircularOrbit } from './components/ui/CircularOrbit';
import { BlogPage } from './components/ui/BlogPage';
import { ReviewsPage } from './components/ui/ReviewsPage';
import { PortfolioPage } from './components/ui/PortfolioPage';
import { useDrafts, type Category } from './drafts';
import { Dashboard } from './components/ui/Dashboard';
import { MastersPage } from './components/ui/MastersPage';
import { sections } from './sections';
const linkedSections = ['agent', 'insta', 'portfolio'];
function HomeDemo() {
  const drafts = useDrafts();
  const [active, setActive] = useState(
    () => linkedSections.find((id) => window.location.hash === `#${id}`) || 'home',
  );
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('nailsprofi-demo-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('nailsprofi-demo-theme', next);
    } catch {
      /* Theme still works for this session. */
    }
  }
  const [navNotice, setNavNotice] = useState('');

  const [openId, setOpenId] = useState<string>();
  function navigate(id: string, materialId?: string) {
    if (linkedSections.includes(id) || linkedSections.includes(window.location.hash.slice(1))) {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search + (linkedSections.includes(id) ? `#${id}` : ''),
      );
    }

    setActive(id);
    setOpenId(materialId);
    setNavNotice('');
  }
  function openFromTable(category: Category, id?: string) {
    if (!id) {
      const items = drafts.values(category).filter((item) => category !== 'masters' || item.visible);
      id = items[category === 'portfolio' ? 0 : Math.floor(Math.random() * items.length)]?.id;
    }
    navigate(sections[category].id, id);
  }
  if (!drafts.base || !drafts.state)
    return (
      <main className="admin-content">
        <p role={drafts.error ? 'alert' : 'status'}>
          {drafts.error || 'Загружаем материалы сайта и локальные черновики…'}
        </p>
        {drafts.error && (
          <button type="button" onClick={() => void drafts.load()}>
            Повторить
          </button>
        )}
      </main>
    );
  return (
    <div className={`admin-workspace ${theme}`}>
      {drafts.syncStatus && (
        <div role="status" className={drafts.syncStatus === 'syncing' ? 'site-sync' : 'site-sync-note'}>
          {drafts.syncStatus === 'syncing' ? (
            <span>Синхронизируем сайт<span className="site-sync-dots" aria-hidden="true"><i /><i /><i /></span></span>
          ) : drafts.syncStatus === 'updated' ? 'Данные сайта обновлены'
            : drafts.syncStatus === 'waiting' ? 'Данные обновятся после закрытия редактора'
            : 'Не удалось обновить данные с GitHub. Открыта локальная копия.'}
        </div>
      )}
      {drafts.release?.status === 'running' && active !== 'agent' && (
        <div className="site-sync-note" role="status">{drafts.release.message}…
          {drafts.release.threadId && <button className="deploy-chat-link" onClick={() => navigate('agent', drafts.release?.threadId)}>Открыть чат</button>}
        </div>
      )}
      <DynamicIslandNav
        release={drafts.release}
        theme={theme}
        onToggleTheme={toggleTheme}
        active={active}
        onNavigate={navigate}
        onPlaceholder={setNavNotice}
      />
      <main className="admin-content">
        {drafts.hasConflicts && (
          <p role="alert">
            В локальной версии сайта изменились материалы, к которым есть черновики. Эти правки сохранены в
            таблице и требуют сверки.
          </p>
        )}
        {drafts.legacyWarning && (
          <p className="island-notice" role="alert">
            {drafts.legacyWarning}
          </p>
        )}
        <AgentChat requestedThread={openId} release={drafts.release} active={active === 'agent'} theme={theme} />
        {navNotice && (
          <p className="island-notice" role="status">
            {navNotice}
          </p>
        )}
        {active === 'insta' ? (
          <CircularOrbit images={drafts.values('portfolio').slice(0, 14).map(item => item.photo)} />
        ) : active === 'home' ? (
          <Dashboard
            drafts={drafts.state.drafts}
            history={drafts.state.history}
            base={drafts.base}
            publishing={drafts.release?.status === 'running'}
            onPublication={(row) => {
              if (row.action !== 'delete' && drafts.values(row.category).some(item => item.id === row.materialId)) {
                openFromTable(row.category, row.materialId);
              } else {
                window.open('https://github.com/dudberoll/nailsprofy-site/commit/' + row.commit, '_blank', 'noopener,noreferrer');
              }
            }}
            onCancel={drafts.cancel}
            onNavigate={navigate}
            onOpen={openFromTable}
          />
        ) : active === 'masters' ? (
          <MastersPage
            commit={drafts.base.base.commit}
            items={drafts.values('masters')}
            openId={openId}
            upload={drafts.upload}
            readPhoto={drafts.readPhoto}
            onSave={(id, value, media) => drafts.update('masters', id, value, media)}
            onRemove={(ids) => drafts.remove('masters', ids)}
          />
        ) : active === 'blog' ? (
          <BlogPage
            openId={openId}
            items={drafts.values('articles')}
            onRemove={(ids) => drafts.remove('articles', ids)}
            photos={drafts}
            onSave={(id, value, media) => drafts.update('articles', id, value, media)}
          />
        ) : active === 'reviews' ? (
          <ReviewsPage
            updatedOn={drafts.base.base.reviewsUpdatedOn}
            openId={openId}
            items={drafts.values('reviews')}
            onRemove={(ids) => drafts.remove('reviews', ids)}
            onSave={(id, value) => drafts.update('reviews', id, value)}
          />
        ) : active === 'portfolio' ? (
          <PortfolioPage
            commit={drafts.base.base.commit}
            openId={openId}
            items={drafts.values('portfolio')}
            onRemove={(ids) => drafts.remove('portfolio', ids)}
            upload={drafts.upload}
            onSave={(id, value, media) => drafts.update('portfolio', id, value, media)}
          />
        ) : active === 'settings' ? (
          <h1>Настройки</h1>
        ) : null}
      </main>
    </div>
  );
}
createRoot(document.getElementById('home-demo')!).render(<HomeDemo />);
