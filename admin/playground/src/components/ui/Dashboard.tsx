import React, { useEffect, useState } from 'react';
import { shortcuts, categoryForInitial } from '../../sections';
import type { Base, Draft, Category, Publication } from '../../drafts';
import { ActivityFeed } from './ActivityFeed';
import { DotField } from './DotField';
import { Butterfly } from './Butterfly';
import { RevealCard } from './RevealCard';
function greeting(hour: number) {
  if (hour < 6) return 'Доброй ночи';
  if (hour < 12) return 'Доброе утро';
  if (hour < 18) return 'Добрый день';
  return 'Добрый вечер';
}
export function Dashboard({
  drafts,
  history,
  base,
  publishing,
  onPublication,
  onCancel,
  onNavigate,
  onOpen,
}: {
  drafts: Draft[];
  history?: Publication[];
  base: Base;
  publishing: boolean;
  onPublication: (row: Publication) => void;
  onCancel: (items: Draft[]) => Promise<void>;
  onNavigate: (id: string) => void;
  onOpen: (category: Category, id?: string) => void;
}) {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const update = () => setHour(new Date().getHours());
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return (
    <section className="welcome" aria-label="Приветствие">
      <div className="welcome-heading">
        <div className="welcome-butterfly butterfly-view">
          <Butterfly
            variant="lines"
            behavior="glide"
            size={150}
            colors={['#f1799e', '#c78cdd', '#88b8ee']}
            ariaLabel="Бабочка"
          />
        </div>
        <div className="welcome-copy">
          <h1>{greeting(hour)}, Татьяна.</h1>
          <p>
            Сегодня в расписании ничего срочного —<br /> можно спокойно заняться контентом и сайтом.
          </p>
        </div>
      </div>
      <div className="quick-actions" aria-label="Быстрые действия">
        {shortcuts.map((action) => (
          <button key={action.id} className="quick-action" onClick={() => onNavigate(action.id)}>
            <RevealCard revealContent={<span>{action.detail} →</span>}>
              <DotField variant="shortcut" />
              <span className="quick-title">{action.label}</span>
            </RevealCard>
          </button>
        ))}
      </div>
      <ActivityFeed
        drafts={drafts}
        history={history}
        base={base}
        publishing={publishing}
        onPublication={onPublication}
        onCancel={onCancel}
        onOpenDraft={(draft) => onOpen(draft.category, draft.materialId)}
        onOpen={(initial) => {
          const category = categoryForInitial(initial);
          if (category) onOpen(category);
        }}
      />
    </section>
  );
}
