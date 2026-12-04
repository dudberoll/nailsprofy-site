import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { UndoToast } from './components/ui/UndoToast';

function Demo() {
  const [open, setOpen] = useState(false);
  return <div className="undo-demo"><button type="button" className="undo-show" onClick={() => setOpen(true)}>Show toast</button><UndoToast open={open} title="Project archived" description="5 seconds remaining to restore project" duration={5000} onDismiss={() => setOpen(false)} /></div>;
}
createRoot(document.getElementById('undo-demo')!).render(<Demo />);
