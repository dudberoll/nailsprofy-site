import React, { useId } from 'react';
import './FoxIcon.css';

export function FoxIcon() {
  const outline = useId();

  return (
    <span className="fox-icon" aria-hidden="true">
      <svg viewBox="0 0 116 112" fill="none" focusable="false">
        <defs>
          <linearGradient id={outline} x1="19" y1="19" x2="106" y2="96" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--fox-copper)" />
            <stop offset=".62" stopColor="var(--fox-rose)" />
            <stop offset="1" stopColor="var(--fox-lilac)" />
          </linearGradient>
        </defs>

        <g stroke={`url(#${outline})`} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
          <path className="fox-icon__fur" d="M39 60c10-13 24-19 39-17 13 2 24 11 27 22 4 13-3 22-15 25-11 3-29 1-43-2H25c-3 0-4-2-3-4 1-3 5-5 10-5l12-2Z" />
          <path strokeWidth=".85" opacity=".75" d="M59 53c9-5 20-6 29 0m3 4c5 4 7 10 7 15M29 83c0 1 0 2-1 3m-3-2v2" />
          <path className="fox-icon__fur" d="M48 63c-1 7-3 12-9 15l-16 3c-5 1-9 4-8 7 0 2 2 3 5 3h27c5 0 10-2 13-6" />
          <path strokeWidth=".85" opacity=".8" d="M19 88v2m4-3-1 3m9-4 9-1m13-10q-2 5-6 7" />

          <g className="fox-icon__tail">
            <path className="fox-icon__fur" d="M99 65c8 4 12 12 10 19-2 9-10 14-21 16-12 2-26 0-38-4-5-2-9-5-11-9 8 2 16 0 23-2 9-3 16-3 23-4 9-2 14-7 14-16Z" />
            <path className="fox-icon__cream" d="M39 87c8 2 16 0 23-2l-2 3 4 2-2 2 5 4-1 4c-6-1-11-2-16-4-5-2-9-5-11-9Z" />
            <path strokeWidth=".85" opacity=".72" d="M70 90c9-2 16-2 23-5 5-2 8-6 9-10M74 95c10 1 19-1 25-5m-47 2q4 2 8 2" />
          </g>

          <path className="fox-icon__fur" d="M23 36c-4-8-5-18-3-25 9 3 16 10 21 17 3-1 7-1 11 0 4-8 10-14 17-17 2 9 0 19-4 26 3 5 4 10 8 14l-6 1 3 4-6 1c-5 8-14 12-23 11-7-1-12-5-18-7l-11-4c-3-1-4-3-2-5 4-3 11-5 14-11Z" />
          <path className="fox-icon__inner-ear" d="M24 29c-1-4-2-9-1-13 6 3 11 8 14 13q-7-2-13 0Zm32 1c3-6 6-11 10-14 0 6-1 12-3 17q-3-2-7-3Z" />
          <path className="fox-icon__cream" d="M12 55c6 0 12-1 17-4 4-3 7-6 11-6 5 0 7 6 12 8 4 2 9 2 14 1l-2 3c-5 8-14 12-23 11-7-1-12-5-18-7l-11-4c-2-1-2-2 0-2Z" />
          <path strokeWidth=".82" opacity=".7" d="M27 35q3-3 7-3m9 0q4-2 8-1m7 7q2 0 5 2M38 58q4 3 9 3m2 2q5 0 9-3M31 28l-4-7m31 7 4-5" />

          <g className="fox-icon__features" strokeWidth=".95">
            <path d="M24 42q3-3 6-1-1 3-4 3Z" />
            <path d="M40 41q5-4 10 0-2 4-6 4-3 0-4-4Z" />
            <path d="M9.8 52c1.1-.7 3.2-.5 4.4.2.8.4.9 1.2.4 1.8l-1.4 1.8c-.5.6-1.2.6-1.8.2l-1.6-1c-1-.6-1.1-2.3 0-3Z" />
          </g>
          <g fill="#fff6e8" stroke="none">
            <circle cx="26" cy="41.9" r=".75" />
            <circle cx="43.4" cy="40.9" r="1" />
          </g>
          <path strokeWidth=".92" d="M14 56q5 3 10 1.5m17-21q3.8-2 7.3-.6" />
          <path strokeWidth=".85" opacity=".8" d="M25 54h.3m3-1.1h.3m-.9 3.1h.3" />
        </g>
      </svg>
    </span>
  );
}
