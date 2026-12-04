import React from 'react';
import { createRoot } from 'react-dom/client';
import { GlassNavbar } from './components/ui/GlassNavbar';
createRoot(document.getElementById('glass-demo')!).render(<GlassNavbar variant="floating" sticky={false} items={[{label:'Platform',href:'#platform'},{label:'Components',href:'#components',badge:'New'},{label:'Showcase',href:'#showcase'},{label:'Docs',href:'#docs'}]} cta={<button type="button" className="px-3.5 py-1.5 rounded-lg bg-white text-black text-xs font-medium">Deploy Now</button>} />);
