// Adapted from EasyUI Circular Orbit. See EASYUI-LICENSE.txt.
import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { instaPhotos } from '../../portfolio-photos';
import './CircularOrbit.css';

function OrbitTile({ src, index, total, rotation, radius }: { src: string; index: number; total: number; rotation: ReturnType<typeof useMotionValue<number>>; radius: number }) {
  const angle = useTransform(rotation, value => value + Math.PI * 2 * index / total);
  const x = useTransform(angle, value => Math.cos(value) * radius);
  const y = useTransform(angle, value => Math.sin(value) * radius);
  const depth = useTransform(angle, value => (Math.cos(value) + 1) / 2);
  const scale = useTransform(depth, value => .42 + value * .58);
  const opacity = useTransform(depth, value => .42 + value * .58);
  const rotate = useTransform(angle, value => Math.sin(value) * 4);
  const zIndex = useTransform(depth, value => Math.round(10 + value * 100));
  const filter = useTransform(depth, value => `blur(${(1 - value) * 1.2}px)`);
  return <motion.div className="orbit-tile" aria-hidden="true" style={{ x, y, scale, opacity, rotate, zIndex, filter }}><img src={src} alt="" draggable={false} /></motion.div>;
}

export function CircularOrbit({ images = instaPhotos, compact = false }: { images?: string[]; compact?: boolean }) {
  const area = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const rotation = useMotionValue(0);
  const targetSpeed = useMotionValue(.00022);
  const speed = useMotionValue(.00022);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (!area.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(area.current);
    return () => observer.disconnect();
  }, []);
  useAnimationFrame((_time, delta) => {
    if (reducedMotion) return;
    const next = speed.get() + (targetSpeed.get() - speed.get()) * .08;
    speed.set(next);
    rotation.set(rotation.get() + delta * next);
  });
  const radius = compact ? Math.max(0, width * .36) : Math.max(40, Math.min(270, width / 2 - 54));
  return <section className={compact ? 'orbit-gallery orbit-gallery--compact' : 'orbit-gallery'} aria-hidden={compact || undefined} aria-label={compact ? undefined : 'Insta'} onMouseEnter={() => targetSpeed.set(0)} onMouseLeave={() => targetSpeed.set(.00022)}>
    <div className="orbit-area" ref={area}>
      {images.map((src, index) => <OrbitTile key={index} src={src} index={index} total={images.length} rotation={rotation} radius={radius} />)}
      {!compact && <span className="orbit-title" aria-hidden="true">Insta</span>}
    </div>
  </section>;
}
