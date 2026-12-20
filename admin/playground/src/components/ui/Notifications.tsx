import type { Release } from '../../drafts';
// Adapted from EasyUI Notification Bell and Notification Stack (MIT; see EASYUI-LICENSE.txt).
import React, { useState } from 'react';
import { Popover } from 'radix-ui';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bell, Info, X } from 'lucide-react';
import './Notifications.css';

const storageKey = 'nailsprofi-dismissed-release';

export function Notifications({ release, onOpenChat }: { release?: Release | null; onOpenChat?: (id: string) => void }) {
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(storageKey); } catch { return null; }
  });
  const notifications = release && release.status !== 'running' && release.id !== dismissed ? [{
    id: release.id,
    title: release.status === 'published' ? 'Сайт обновлён' : 'Публикация требует внимания',
    description: release.message + (release.commit ? ' · ' + release.commit.slice(0, 7) : ''),
  }] : [];
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const reducedMotion = useReducedMotion();
  function dismiss(id: string) {
    setDismissed(id);
    try { localStorage.setItem(storageKey, id); } catch { /* Dismiss for this session. */ }
  }

  return <Popover.Root open={open} onOpenChange={setOpen}>
    <Popover.Trigger asChild><motion.button type="button" className="notification-bell" aria-label={`Уведомления: ${notifications.length}`} whileHover={reducedMotion ? undefined : { scale: 1.05 }} whileTap={reducedMotion ? undefined : { scale: .95 }}><Bell aria-hidden="true" />{notifications.length > 0 && <span className="notification-bell__count" aria-hidden="true">{notifications.length > 99 ? '99+' : notifications.length}</span>}</motion.button></Popover.Trigger>
    <Popover.Content className="notification-panel" sideOffset={0} align="end" collisionPadding={12} aria-label="Уведомления">
      <div className="notification-panel__header"><span className="notification-panel__label"><Bell aria-hidden="true" /> Уведомления ({notifications.length})</span>{notifications.length > 1 && <button type="button" onClick={() => setExpanded(current => !current)}>{expanded ? 'Свернуть' : 'Развернуть'}</button>}</div>
      <div className={`notification-stack${expanded ? ' is-expanded' : ''}`}>
        <AnimatePresence initial={false}>
          {notifications.length === 0 ? <p className="notification-stack__empty">Нет уведомлений</p> : notifications.slice(0, expanded ? notifications.length : 3).map((item, index) => <motion.div key={item.id} layout className="notification-card" inert={!expanded && index > 0} initial={reducedMotion ? false : { opacity: 0, y: -20, scale: .95 }} animate={{ opacity: 1, y: expanded ? 0 : index * 12, scale: expanded ? 1 : 1 - index * .04 }} exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 80, scale: .9 }} transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 350, damping: 30 }} style={{ zIndex: notifications.length - index }} drag={reducedMotion ? false : 'x'} dragConstraints={{ left: 0, right: 100 }} onDragEnd={(_, info) => { if (info.offset.x > 60) dismiss(item.id); }}>
            <button type="button" className="notification-card__body" title={release?.threadId ? 'Открыть чат публикации' : undefined} onClick={() => {
              if (release?.threadId && onOpenChat) { setOpen(false); onOpenChat(release.threadId); }
              else setExpanded(current => !current);
            }}><Info className="notification-card__icon" aria-hidden="true" /><span><strong>{item.title}</strong><span className="notification-card__description">{item.description}</span></span></button><button type="button" aria-label={`Убрать: ${item.title}`} onClick={() => dismiss(item.id)}><X aria-hidden="true" /></button>
          </motion.div>)}
        </AnimatePresence>
      </div>
    </Popover.Content>
  </Popover.Root>;
}
