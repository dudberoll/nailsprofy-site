import React from 'react';
import { LineMascot } from './LineMascot';
import './FoxIcon.css';

export function FoxIcon() {
  return (
    <LineMascot className="fox-icon">
      <path stroke="none" d="M71 43C83 42 94 47 100 54C100 77 88 76 63 79L48 83Q70 75 81 62L77 60L80 56L72 48Z" />
      <path fill="none" d="M71 43C83 42 94 47 100 54" />
      <path fill="none" strokeWidth=".95" opacity=".72" d="M72 47Q91 45 99 59M81 51Q89 52 93 56M80 66L77 70" />
      <path d="M26 80Q27 85 19 88C9 90 10 98 18 98H42M30 98Q25 95 31 90" />
      <path fill="none" strokeWidth=".9" d="M17 97Q16 94 19 93M21 98Q20 95 23 94" />
      <g transform="rotate(-8 44 58)">
        <path d="M17 51Q10 35 15 14Q28 17 39 33Q45 32 51 33Q64 17 77 15Q81 36 73 52L81 61L75 62L79 67Q45 100 8 67L13 64L7 61Z" />
        <g fill="none" strokeWidth=".95" opacity=".8">
          <path d="M20 46Q15 34 18 20Q27 25 34 36Q25 37 20 46ZM57 36Q64 26 74 21Q76 34 70 46Q65 38 57 36Z" />
          <path d="M20 27L23 38M23 30L26 36M71 27L68 38M67 31L65 36" />
          <path d="M10 60C26 53 35 59 44 65Q59 52 78 59M16 66Q24 73 34 75M59 73Q67 70 72 65" />
          <path d="M39 38Q44 37 49 38M42 41H46M21 63L23 64M26 64L28 65M60 65L62 64M65 64L67 63" />
        </g>
        <path fill="none" strokeWidth="1.65" d="M21 50Q27 57 34 51M54 51Q61 57 67 50" />
        <path d="M40 64Q44 62 48 64Q48 67 44 69Q40 67 40 64Z" />
        <path fill="none" strokeWidth="1" d="M44 69Q41 73 38 71M44 69Q47 73 50 71" />
      </g>
      <g className="fox-icon__tail">
        <path d="M100 54C128 71 116 108 75 107Q49 107 28 85Q42 88 62 80C81 73 100 84 100 54Z" />
        <g fill="none" strokeWidth="1" opacity=".84">
          <path d="M62 80L55 88L65 86L59 94L70 94L65 100L75 107" />
          <path d="M68 84C83 81 101 86 104 66M73 89Q98 90 106 77M74 101Q102 102 109 83M40 90Q48 95 55 96" />
          <circle cx="78" cy="95" r="2" />
          <circle cx="85" cy="94" r="1.15" />
          <circle cx="91" cy="93" r=".7" />
        </g>
      </g>
    </LineMascot>
  );
}
