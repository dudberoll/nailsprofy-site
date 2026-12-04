import React from 'react';
import { createRoot } from 'react-dom/client';
import { RevealCard } from './components/ui/RevealCard';

createRoot(document.getElementById('new-components')!).render(
  <RevealCard
    revealContent={<div className="text-xs text-light space-y-1"><div>✓ Latency: 0.12ms</div><div>✓ Region: us-east-1</div></div>}
    className="max-w-sm w-full p-6 bg-dark border border-dark"
  >
    <h4 className="text-sm font-semibold text-light mb-1">Interactive 3D Tilt</h4>
    <p className="text-xs text-muted">Hover cursor to rotate perspective and reveal telemetry.</p>
  </RevealCard>
);
