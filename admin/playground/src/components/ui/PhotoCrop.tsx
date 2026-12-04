import React, { useEffect, useRef, useState } from 'react';

export type CropPosition = { zoom: number; x: number; y: number; fraction?: number };
export function PhotoCrop({ url, onCrop, initialCrop, onCropPosition, preserveInitial = false, circleFraction = 0.85 }: { url: string; onCrop: (image: string) => void; initialCrop?: CropPosition; onCropPosition?: (crop: CropPosition) => void; preserveInitial?: boolean; circleFraction?: number }) {
  const changed = useRef(!preserveInitial);
  const image = useRef<HTMLImageElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [aspect, setAspect] = useState(1);
  const [zoom, setZoom] = useState(initialCrop?.zoom ?? 1);
  const [position, setPosition] = useState({ x: initialCrop?.x ?? 0, y: initialCrop?.y ?? 0 });
  const width = Math.min(1, aspect);
  const height = Math.min(1, 1 / aspect);
  const fraction = initialCrop?.fraction ?? circleFraction;
  const circle = Math.min(width, height) * fraction;
  useEffect(() => {
    const img = image.current;
    if (!img?.complete || !img.naturalWidth || !changed.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const context = canvas.getContext('2d');
    if (!context) return;
    const scaledWidth = width * zoom;
    const scaledHeight = height * zoom;
    context.drawImage(img, (circle / 2 + position.x - scaledWidth / 2) / circle * 512, (circle / 2 + position.y - scaledHeight / 2) / circle * 512, scaledWidth / circle * 512, scaledHeight / circle * 512);
    onCrop(canvas.toDataURL('image/jpeg', .9));
    onCropPosition?.({ zoom, x: position.x, y: position.y, fraction });
  }, [aspect, zoom, position, url, onCrop, onCropPosition]);
  function clamp(x: number, y: number, scale = zoom) {
    const maxX = (width * scale - circle) / 2;
    const maxY = (height * scale - circle) / 2;
    return { x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) };
  }
  return <div className="photo-crop">
    <div className="photo-crop-stage" ref={stage} tabIndex={0} role="group" aria-label="Положение фотографии. Перемещайте стрелками клавиатуры." onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, left: position.x, top: position.y }; }} onPointerMove={e => { if (!drag.current || !stage.current) return; const size = stage.current.clientWidth; changed.current = true; setPosition(clamp(drag.current.left + (e.clientX - drag.current.x) / size, drag.current.top + (e.clientY - drag.current.y) / size)); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onKeyDown={e => { const moves: Record<string, [number, number]> = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }; if (moves[e.key]) { e.preventDefault(); changed.current = true; const [x, y] = moves[e.key]; setPosition(clamp(position.x + x, position.y + y)); } }}>
      <img ref={image} src={url} alt="Выбранная фотография мастера" draggable={false} onLoad={e => { const img = e.currentTarget; setAspect(img.naturalWidth / img.naturalHeight); setPosition(current => ({ ...current })); }} style={{ width: `${width * 100}%`, height: `${height * 100}%`, transform: `translate(-50%, -50%) translate(${position.x * 100 / width}%, ${position.y * 100 / height}%) scale(${zoom})` }} />
      <div className="photo-crop-mask" style={{ width: `${circle * 100}%` }} aria-hidden="true" />
    </div>
    <label className="photo-crop-zoom">Масштаб<input type="range" min="1" max="3" step="0.01" value={zoom} onChange={e => { const value = Number(e.target.value); changed.current = true; setZoom(value); setPosition(clamp(position.x, position.y, value)); }} /></label>
  </div>;
}
