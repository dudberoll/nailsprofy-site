import React, { useId } from 'react';
import './JellyfishIcon.css';

export function JellyfishIcon() {
  const id = useId();
  const outline = `${id}-outline`;
  const glass = `${id}-glass`;

  return (
    <span className="jellyfish-icon" aria-hidden="true">
      <svg viewBox="0 0 112 112" fill="none" focusable="false">
        <defs>
          <linearGradient id={outline} x1="22" y1="19" x2="87" y2="103" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--jellyfish-blue)" />
            <stop offset=".49" stopColor="var(--jellyfish-lilac)" />
            <stop offset=".76" stopColor="var(--jellyfish-rose)" />
            <stop offset="1" stopColor="var(--jellyfish-blue)" />
          </linearGradient>
          <radialGradient id={glass} cx=".33" cy=".18" r=".94">
            <stop stopColor="var(--jellyfish-blue)" stopOpacity=".23" />
            <stop offset=".55" stopColor="var(--jellyfish-lilac)" stopOpacity=".09" />
            <stop offset="1" stopColor="var(--jellyfish-rose)" stopOpacity=".18" />
          </radialGradient>
        </defs>

        <g stroke={`url(#${outline})`} strokeLinecap="round" strokeLinejoin="round">
          <g className="jellyfish-icon__tentacles" strokeWidth="1.05">
            <path opacity=".72" d="M24 54c-8 10 0 15 3 21 4 9-6 15-5 23m10-41c3 9-3 14-1 22 2 7 10 10 9 19" />
            <path d="M43 56c-2 10-11 13-7 22 3 5 8 8 8 15 0 5-2 9 2 13m12-49c7 9 1 15-2 21-4 9 4 15 4 22" />
            <path opacity=".78" d="M70 57c-3 9 3 14 6 20 4 9-4 11-6 20m12-41c7 7 2 14 0 21-2 9 4 13 7 20m1-43c-2 9 8 12 8 20 0 6-6 10-6 16" />
            <path fill={`url(#${glass})`} strokeWidth=".9" d="M47 54c11 9 7 13 2 20-5 7-4 13 0 19-7-3-11-9-8-16 2-5 9-12 6-23Zm18 1c8 8-1 14 0 22 0 5 7 9 7 14-5-5-13-7-13-15 0-7 8-12 6-21Z" />
            <path opacity=".52" strokeWidth=".75" d="M45 77c-4 7 0 11 2 14m15-16c-1 6 4 9 6 11" />
          </g>

          <g className="jellyfish-icon__bell">
            <path fill={`url(#${glass})`} strokeWidth="1.55" d="M16 50c1-18 12-32 27-37 16-6 33-2 44 9 8 8 12 19 10 28-1 5-8 8-17 10-15 3-39 2-53-2-7-2-11-5-11-8Z" />
            <path opacity=".69" strokeWidth="1" d="M17 52c6-6 19-10 34-11 19-1 38 3 45 10" />
            <path strokeWidth="1.18" d="M18 53q4 2 7 1 4 6 8 2 4 6 9 2 5 5 9 1 6 5 11 0 6 4 10-1 5 4 9-2 5 3 8-2 5 1 7-3" />
            <path opacity=".57" strokeWidth=".85" d="M22 44c2-11 10-22 20-26m6-2c6-2 13-2 19 0m-27 32c-1-10 3-23 10-29m3 30c-2-11 1-22 3-29m8 29c2-11 1-23-3-29m16 31c3-10-2-20-9-28m17 29c1-8-3-15-8-20" />
            <path opacity=".65" strokeWidth=".9" d="M45 47c-1-4 2-7 5-6 4 1 4 6 0 7-2 1-4 0-5-1Zm13-2c-3-3-1-7 3-7 4 1 5 5 2 7-1 1-4 1-5 0Z" />
            <g fill="var(--jellyfish-blue)" stroke="none" opacity=".78">
              <circle cx="32" cy="30" r="1.1" />
              <circle cx="35" cy="25" r=".65" />
              <circle cx="29" cy="38" r=".82" />
              <circle cx="53" cy="16" r=".82" />
              <circle cx="75" cy="24" r=".7" />
              <circle cx="90" cy="43" r="1" />
            </g>
          </g>
        </g>
      </svg>
    </span>
  );
}
