import React, { useId } from 'react';
import './FawnIcon.css';

export function FawnIcon() {
  const outline = useId();

  return (
    <span className="fawn-icon" aria-hidden="true">
      <svg viewBox="0 0 112 112" fill="none" focusable="false">
        <defs>
          <linearGradient id={outline} x1="22" y1="16" x2="95" y2="100" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--fawn-rose)" />
            <stop offset=".54" stopColor="var(--fawn-lilac)" />
            <stop offset="1" stopColor="var(--fawn-blue)" />
          </linearGradient>
        </defs>

        <g stroke={`url(#${outline})`} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <path className="fawn-icon__tail" d="M88 60c2-6 6-10 11-11 1 6-3 12-9 15m2-4 4-6" />
          <path opacity=".66" d="M55 72c1 8 0 14-3 20l-3 9h-5l3-9 1-10m32-10c3 7 3 14 0 20l-3 9h-5l3-10-2-10" />

          <path className="fawn-icon__coat" d="M49 46c3 7 6 12 13 14 4 1 8-2 13-3 10-2 18 2 18 10 0 5-3 9-5 13l1 11-4 14h-6l4-14-4-11c-7 4-16 4-23 0l-6-2-4 12-8 15h-6l8-17 3-15c-4-6-5-13-2-21Z" />
          <path opacity=".7" d="M47 55c-2 8 0 15 6 19 3 3 8 5 13 5m15-3c3-3 4-7 3-11m-52 40 2-4m45 4 2-4" />
          <path opacity=".55" d="M52 58c2 5 6 8 10 9m5 8c4 1 8 0 11-2" />
          <g className="fawn-icon__spots" strokeWidth=".9">
            <ellipse cx="68" cy="65" rx="2.3" ry="1.1" />
            <ellipse cx="76" cy="63.5" rx="2.2" ry="1.1" />
            <ellipse cx="83.5" cy="62.5" rx="1.8" ry="1" />
            <ellipse cx="72.5" cy="70" rx="2" ry="1" />
            <ellipse cx="80" cy="68.5" rx="2.1" ry="1.1" />
          </g>

          <g className="fawn-icon__head">
            <path className="fawn-icon__coat" d="M29 34C20 31 13 20 14 11c0-3 3-4 6-3 11 3 18 13 17 22Z" />
            <path opacity=".7" d="M30 30c-6-4-10-11-10-17 6 3 11 8 13 15" />
            <g className="fawn-icon__ear">
              <path className="fawn-icon__coat" d="M51 31c-1-9 5-20 14-24 3-1 5 0 5 3 2 10-3 20-12 25Z" />
              <path opacity=".7" d="M55 29c1-7 5-13 10-16 0 6-3 12-8 16" />
            </g>

            <path className="fawn-icon__coat" d="M25 39c2-8 10-13 17-13 9-1 19 5 21 13 1 6-3 12-8 15-4 2-8 2-12 4-4 2-9-1-12-5-4-4-7-9-6-14Z" />
            <path strokeWidth=".95" opacity=".78" d="M39.5 52.6v1.2q2.1 1.4 4.4-.4M30.5 37q2-1.8 4.2-1.6m14.9.3q3.2-.7 5.4 1.5" />
            <path strokeWidth=".85" opacity=".68" d="M37 32q2-2 4.6-1.5m.2 2.6q2.2-1.6 4.5-1M29.8 45.8q2.1 2 4.6 2.2m14.4.7q4.3-.7 7.2-3.5" />
            <g className="fawn-icon__eyes" strokeWidth=".95">
              <path d="M29.8 42c1.6-2.8 3.8-3.5 5.5-1.5 1.3 1.5.5 3.8-1.3 4.3-1.7.5-3.2-.7-4.2-2.8Z" />
              <path d="M48.8 42.5c1.6-3.1 5.3-3.9 8-1.6-1 2.9-3.2 4.6-5.5 4.2-1.6-.3-2.4-1.2-2.5-2.6Z" />
              <path fill="none" d="m30.5 41.1-1.5-1.2m26.8.4 1.6-1.5" />
            </g>
            <g fill="#fff6f9" stroke="none">
              <circle cx="32.1" cy="41.2" r=".85" />
              <circle cx="51.9" cy="41.1" r="1" />
            </g>
            <path className="fawn-icon__features" d="M37.4 49.9c1-.5 3.1-.5 4.2 0 .5.2.6.7.2 1.1l-1.8 1.6c-.3.3-.7.3-1 0L37.2 51c-.4-.4-.3-.9.2-1.1Z" />
          </g>

          <g className="fawn-icon__bow">
            <path d="M39 62c-4-6-9-6-9-3-1 2 1 7 9 5m3-2c4-5 9-5 10-2 0 3-3 6-10 4m-3 1c-1 4-3 6-4 7m7-7c2 3 4 5 6 5" />
            <ellipse cx="40.5" cy="63.5" rx="1.9" ry="1.7" />
          </g>
        </g>
      </svg>
    </span>
  );
}
