// Adapted from EasyUI Notification Bell and Notification Stack (MIT; see EASYUI-LICENSE.txt).
import React, { useState } from 'react';
import { Popover } from 'radix-ui';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bell, Info, X } from 'lucide-react';
import './Notifications.css';

const examples = [
  { id: '1', title: 'Пример уведомления', description: 'Здесь появятся сообщения о событиях в админке.' },
  { id: '2', title: 'Пример обновления', description: 'Уведомления пока работают в демонстрационном режиме.' },
  { id: '3', title: 'Пример сообщения', description: 'Настоящие события ещё не подключены.' },
];

export function Notifications() {
  const [notifications, setNotifications] = useState(examples);
  const [expanded, setExpanded] = useState(false);
  const reducedMotion = useReducedMotion();
  const dismiss = (id: string) => setNotifications(current => current.filter(item => item.id !== id));

  return <Popover.Root>
    <Popover.Trigger asChild><motion.button type="button" className="notification-bell" aria-label={`Уведомления: ${notifications.length}`} whileHover={reducedMotion ? undefined : { scale: 1.05 }} whileTap={reducedMotion ? undefined : { scale: .95 }}><Bell aria-hidden="true" />{notifications.length > 0 && <span className="notification-bell__count" aria-hidden="true">{notifications.length > 99 ? '99+' : notifications.length}</span>}</motion.button></Popover.Trigger>
    <Popover.Content className="notification-panel" sideOffset={0} align="end" collisionPadding={12} aria-label="Уведомления">
      <div className="notification-panel__header"><span className="notification-panel__label"><Bell aria-hidden="true" /> Уведомления ({notifications.length})</span><button type="button" onClick={() => setNotifications(current => [{ id: `${Date.now()}-${current.length}`, title: 'Пример уведомления', description: 'Демонстрационное сообщение.' }, ...current])}>+ Пример</button>{notifications.length > 1 && <button type="button" onClick={() => setExpanded(current => !current)}>{expanded ? 'Свернуть' : 'Развернуть'}</button>}</div>
      <div className={`notification-stack${expanded ? ' is-expanded' : ''}`}>
        <AnimatePresence initial={false}>
          {notifications.length === 0 ? <p className="notification-stack__empty">Нет уведомлений</p> : notifications.slice(0, expanded ? notifications.length : 3).map((item, index) => <motion.div key={item.id} layout className="notification-card" inert={!expanded && index > 0} initial={reducedMotion ? false : { opacity: 0, y: -20, scale: .95 }} animate={{ opacity: 1, y: expanded ? 0 : index * 12, scale: expanded ? 1 : 1 - index * .04 }} exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 80, scale: .9 }} transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 350, damping: 30 }} style={{ zIndex: notifications.length - index }} drag={reducedMotion ? false : 'x'} dragConstraints={{ left: 0, right: 100 }} onDragEnd={(_, info) => { if (info.offset.x > 60) dismiss(item.id); }}>
            <button type="button" className="notification-card__body" aria-expanded={expanded} onClick={() => setExpanded(current => !current)}><Info className="notification-card__icon" aria-hidden="true" /><span><strong>{item.title}</strong><span className="notification-card__description">{item.description}</span></span></button><button type="button" aria-label={`Убрать: ${item.title}`} onClick={() => dismiss(item.id)}><X aria-hidden="true" /></button>
          </motion.div>)}
        </AnimatePresence>
      </div>
    </Popover.Content>
  </Popover.Root>;
}
