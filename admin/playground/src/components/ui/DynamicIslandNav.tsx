import type { Release } from '../../drafts';
import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Settings, UserRound, Sun, Moon, Sparkles } from 'lucide-react';
import './DynamicIslandNav.css';
import { Notifications } from './Notifications';

import { navigation as items } from '../../sections';

export function DynamicIslandNav({ release, active, onNavigate, onPlaceholder, theme, onToggleTheme }: { release?: Release | null; active: string; onNavigate: (id: string, threadId?: string) => void; onPlaceholder: (message: string) => void; theme: 'dark' | 'light'; onToggleTheme: () => void }) {
  const reduceMotion = useReducedMotion();
  return <header className="island-header">
    <div className="island-leading"><div className="island-brand"><button type="button" onClick={() => onNavigate('insta')}>Insta</button></div>
      <button type="button" className="island-mark" aria-label="Открыть чат с ИИ-агентом" aria-current={active === 'agent' ? 'page' : undefined} onClick={() => onNavigate('agent')}><Sparkles aria-hidden="true" /></button></div>
    <div className="island-navigation">
      <nav className="island-nav" aria-label="Разделы редактора">{items.map(item => <button key={item.id} type="button" aria-current={active === item.id ? 'page' : undefined} onClick={() => onNavigate(item.id)}>{active === item.id && <motion.span className="island-active" layoutId="active-navigation" transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 30, mass: .8 }} />}<span>{item.label}</span></button>)}</nav>
    </div>
    <div className="island-actions" aria-label="Управление"><Notifications release={release} onOpenChat={id => onNavigate('agent', id)} /><button type="button" aria-label="Настройки" title="Настройки" aria-current={active === 'settings' ? 'page' : undefined} onClick={() => onNavigate('settings')}><Settings /></button><button type="button" aria-label="Аккаунт" title="Аккаунт" onClick={() => onPlaceholder('Настройки аккаунта появятся позже.')}><UserRound /></button><button type="button" aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'} title={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'} onClick={onToggleTheme}>{theme === 'dark' ? <Sun /> : <Moon />}</button></div>
  </header>;
}
