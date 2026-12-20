import React from 'react';
import { LineMascot } from './LineMascot';
import './FawnIcon.css';

export function FawnIcon() {
  return (
    <LineMascot className="fawn-icon">
      <g className="fawn-icon__tail">
        <path d="M94 72Q98 63 112 62Q111 78 101 81" />
        <path fill="none" strokeWidth=".85" d="M97 76Q101 70 107 67" />
      </g>
      <path d="M64 60C76 74 99 59 104 86Q107 105 82 105H65L64 88L60 104Q59 108 49 107L51 89L46 104Q45 107 36 106Q42 91 39 80L39 76M49 70L56 65" />
      <g fill="none" strokeWidth=".95" opacity=".8">
        <path d="M68 104Q68 97 76 97C78 85 91 85 95 92M78 101Q89 102 95 98M54 76Q54 82 60 86M37 102L46 103M50 103L60 104" />
        <path d="M69 68C79 74 94 67 99 84M87 89Q81 90 80 94" />
        <circle cx="73" cy="76" r="2.1" />
        <circle cx="85" cy="76" r="2.6" />
        <circle cx="79" cy="82" r="1.6" />
        <circle cx="93" cy="81" r="1.4" />
      </g>
      <g strokeWidth="1.15">
        <path d="M44 70C25 56 24 83 44 73M49 70C67 54 70 82 49 73M45 74Q43 82 36 84M48 74Q49 81 53 83" />
        <circle cx="46.5" cy="71.5" r="2.6" />
      </g>
      <g className="fawn-icon__head">
        <path d="M21 41C10 41 4 25 6 14Q23 14 32 27" />
        <path fill="none" strokeWidth=".9" d="M22 39Q13 33 11 19Q22 23 28 32M16 26L21 33" />
        <g className="fawn-icon__ear">
          <path d="M57 25Q67 9 86 8Q87 29 69 36" />
          <path fill="none" strokeWidth=".9" d="M63 28Q69 18 81 13Q78 25 68 31M74 21L69 26" />
        </g>
        <path d="M20 46C20 33 31 25 42 24L39 20Q44 19 48 22L47 17Q53 18 57 25C75 30 78 52 62 61Q47 71 33 64Q20 59 20 46Z" />
        <g fill="none" strokeWidth=".9" opacity=".78">
          <path d="M24 43C26 34 36 32 40 42Q44 51 39 54M67 40C64 29 52 32 50 42Q49 48 52 52M33 59C35 49 53 47 57 57M29 56L33 54M58 52L63 53" />
          <path d="M42 29L43 32M47 28L48 31M52 28L53 30" />
        </g>
        {[33, 58].map(x => (
          <g key={x} transform={`translate(${x} ${x === 33 ? 46 : 43})`} strokeWidth="1.15">
            <path transform={x === 33 ? 'scale(-1 1)' : undefined} d="M-4 0Q-.6-5.3 5.3-.5Q-.2 5.7-4 0Z" />
            <circle cx=".3" cy=".2" r="1.85" fill="var(--lilac)" stroke="none" />
          </g>
        ))}
        <path d="M41 56Q44 54 48 55Q48 58 45 59Q42 59 41 56Z" />
        <path fill="none" strokeWidth="1" d="M45 59Q44 62 41 61M45 59Q47 62 50 60" />
      </g>
    </LineMascot>
  );
}
