import React from 'react';
import { createRoot } from 'react-dom/client';
import { Butterfly } from './components/ui/Butterfly';
createRoot(document.getElementById('butterfly-demo')!).render(<div className="butterfly-view"><Butterfly size={380} colors={['#e78aaf', '#ae8dde', '#81afea']} ariaLabel="Бабочка с узорчатыми крыльями" /></div>);
