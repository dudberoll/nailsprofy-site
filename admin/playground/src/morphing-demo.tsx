import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MorphingIcon } from './components/ui/MorphingIcon';

function Bookmark({ checked = false }: { checked?: boolean }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={checked ? '#34d399' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>{checked && <path d="m9 10 2 2 4-4"/>}</svg>;
}
function Demo() {
  const [active, setActive] = useState(false);
  return <button className="morph-button" onClick={() => setActive(!active)} aria-label={active ? 'Убрать закладку' : 'Добавить закладку'} aria-pressed={active}><MorphingIcon active={active} from={<Bookmark />} to={<Bookmark checked />} size={20} /></button>;
}
createRoot(document.getElementById('morphing-icon')!).render(<Demo />);
