// Adapted from EasyUI Undo Toast (MIT; see EASYUI-LICENSE.txt).
import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Github, Undo2, X } from 'lucide-react';
import { motionTransitions } from '../../lib/motion-tokens';
import './UndoToast.css';

type Props = { open?: boolean; title?: string; description?: string; duration?: number; onDismiss?: () => void; onUndo?: () => void; restoredMessage?: string };
export function UndoToast({ open = true, title = 'Agent Deployed', description = '', duration = 5000, onDismiss, onUndo, restoredMessage = 'Отменено' }: Props) {
  const [remaining, setRemaining] = useState(duration);
  const [paused, setPaused] = useState(false);
  const [restored, setRestored] = useState(false);
  const reducedMotion = useReducedMotion();
  useEffect(() => { if (open) { setRemaining(duration); setRestored(false); } }, [open, duration]);
  useEffect(() => {
    if (!open || paused || restored || duration <= 0) return;
    const timer = window.setInterval(() => setRemaining(value => Math.max(0, value - 50)), 50);
    return () => window.clearInterval(timer);
  }, [open, paused, restored, duration]);
  useEffect(() => { if (open && !remaining) onDismiss?.(); }, [open, remaining, onDismiss]);
  useEffect(() => {
    if (!restored) return;
    const timer = window.setTimeout(() => onDismiss?.(), 1400);
    return () => window.clearTimeout(timer);
  }, [restored, onDismiss]);
  if (!open) return null;
  return <motion.div className="undo-toast" role="status" aria-live="polite" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }} initial={reducedMotion ? false : { opacity: 0, y: 16, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={motionTransitions.springSnappy}>
    <span className="undo-toast__icon">{restored ? <Check size={16} color="#34d399" aria-hidden="true" /> : <Github size={16} aria-hidden="true" />}</span>
    <div className="undo-toast__content"><strong>{restored ? restoredMessage : title}</strong>{description && !restored && <span>{description}</span>}</div>
    <div className="undo-toast__actions">{!restored && <button className="undo-toast__undo" type="button" onClick={() => { setRestored(true); onUndo?.(); }}><Undo2 size={12} aria-hidden="true" />Undo</button>}<button className="undo-toast__close" type="button" onClick={onDismiss} aria-label="Закрыть уведомление"><X size={14} /></button></div>
    {!restored && <div className="undo-toast__track" aria-hidden="true"><div className="undo-toast__progress" style={{ transform: `scaleX(${duration > 0 ? remaining / duration : 1})` }} /></div>}
  </motion.div>;
}
