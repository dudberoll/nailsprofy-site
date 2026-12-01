import React, { useCallback, useEffect, useRef } from 'react';
import { ConfirmLeaveContext } from './use-confirm-leave.js';
import './confirm-leave-dialog.css';

export default function ConfirmLeaveDialog({ children }) {
  const dialog = useRef(null);
  const pending = useRef(null);

  const confirmLeave = useCallback((editor) => {
    if (editor?.saving || pending.current) return Promise.resolve(false);
    if (!editor?.dirty) return Promise.resolve(true);

    return new Promise((resolve) => {
      pending.current = { editor, resolve };
      dialog.current.showModal();
    });
  }, []);

  function finish(choice) {
    dialog.current.close(choice);
  }

  async function settle() {
    const request = pending.current;
    if (!request) return;
    const choice = dialog.current.returnValue;
    try {
      if (choice === 'save') {
        request.resolve(await request.editor.save());
      } else if (choice === 'discard') {
        request.editor.discard();
        request.resolve(true);
      } else {
        request.resolve(false);
      }
    } catch {
      request.resolve(false);
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }

  useEffect(() => () => {
    pending.current?.resolve(false);
    pending.current = null;
  }, []);

  return <ConfirmLeaveContext.Provider value={confirmLeave}>
    {children}
    <dialog className="np-leave-dialog" ref={dialog} onClose={settle} onCancel={(event) => {
      event.preventDefault();
      finish('stay');
    }} aria-labelledby="np-leave-title">
      <h2 id="np-leave-title">Есть несохранённые изменения</h2>
      <div className="np-leave-actions">
        <button type="button" autoFocus onClick={() => finish('stay')}>Остаться</button>
        <button type="button" onClick={() => finish('discard')}>Уйти без сохранения</button>
        <button className="np-leave-save" type="button" onClick={() => finish('save')}>Сохранить и уйти</button>
      </div>
    </dialog>
  </ConfirmLeaveContext.Provider>;
}
