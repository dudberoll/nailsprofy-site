// Adapted from EasyUI SettleModal (MIT; see EASYUI-LICENSE.txt).
import React from 'react';
import { Dialog } from 'radix-ui';
import { motion, useReducedMotion } from 'framer-motion';
import './SettleModal.css';

export function SettleModal({ open, onClose, title, description, children, container }: {
  open: boolean; onClose: () => void; title: string; description: React.ReactNode; children: React.ReactNode; container?: HTMLElement | null;
}) {
  const reducedMotion = useReducedMotion();
  return <Dialog.Root open={open} onOpenChange={value => { if (!value) onClose(); }}>
    <Dialog.Portal container={container}>
      <Dialog.Overlay className="settle-modal__overlay" />
      <Dialog.Content className="settle-modal" asChild>
        <motion.div initial={reducedMotion ? false : { opacity: 0, scale: .94, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: .42, ease: [.16, 1, .3, 1] }}>
          <Dialog.Title className="settle-modal__title">{title}</Dialog.Title>
          <Dialog.Description className="settle-modal__description">{description}</Dialog.Description>
          <div className="settle-modal__actions">{children}</div>
        </motion.div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
