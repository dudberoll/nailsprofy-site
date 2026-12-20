import React, { useId } from 'react';
import './LineMascot.css';

export function LineMascot({ className, children }: { className: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <span className={`line-mascot ${className}`} aria-hidden="true">
      <svg viewBox="0 0 120 120" fill="none" focusable="false">
        <defs>
          <linearGradient id={`${id}-line`} x1="20" y1="20" x2="95" y2="100" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--rose)" />
            <stop offset=".52" stopColor="var(--lilac)" />
            <stop offset="1" stopColor="var(--blue)" />
          </linearGradient>
          <radialGradient id={`${id}-glass`} cx=".3" cy=".15" r=".95">
            <stop stopColor="var(--rose)" stopOpacity=".17" />
            <stop offset=".56" stopColor="var(--lilac)" stopOpacity=".05" />
            <stop offset="1" stopColor="var(--blue)" stopOpacity=".13" />
          </radialGradient>
        </defs>
        <g stroke={`url(#${id}-line)`} fill={`url(#${id}-glass)`} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          {children}
        </g>
      </svg>
    </span>
  );
}
