import React from 'react';
import { createRoot } from 'react-dom/client';
import { PhotoBox } from './components/ui/PhotoBox';
createRoot(document.getElementById('photo-demo')!).render(<div className="photo-demo"><PhotoBox /><p className="photo-hint">Наведите на коробку, затем нажмите на фотографию.</p></div>);
