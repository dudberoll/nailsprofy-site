// Category navigation adapted from EasyUI Glass Navbar (MIT; see EASYUI-LICENSE.txt).
import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import './Palette.css';

import { filters } from '../../sections';
const categories = ['Все', ...filters.map(section => section.label)];
export function Palette({ selected, onSelect }: { selected: string; onSelect: (category: string) => void }) {
  const reducedMotion = useReducedMotion();
  return <div className="palette" role="group" aria-label="Фильтр обновлений">
    {categories.map(name => <button key={name} type="button" className="palette__option" aria-pressed={selected === name} onClick={() => onSelect(name)}>{selected === name && <motion.span className="palette__active" layoutId="category-active" transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 26, mass: .9 }} />}<span className="palette__text">{name}</span></button>)}
  </div>;
}
