import React, { useEffect, useRef, useState } from 'react';
import './ArticlePhotoCrop.css';

export type Frame = { x: number; y: number; zoom: number };
export type Mode = 'desktop' | 'mobile';
const ratios: Record<Mode, number> = { desktop: 16 / 9, mobile: 4 / 3 };
const initial = (): Frame => ({ x: .5, y: .5, zoom: 1 });
const clamp = (n: number) => Math.max(0, Math.min(1, n));
function dimensions(width: number, height: number, ratio: number, frame: Frame) {
  const cropWidth = Math.min(width, height * ratio) / frame.zoom;
  const cropHeight = cropWidth / ratio;
  return { cropWidth, cropHeight, left: (width - cropWidth) * frame.x, top: (height - cropHeight) * frame.y };
}

export function ArticlePhotoCrop({ src, initialFrames, onCancel, onApply }: { src: string; initialFrames?: Record<Mode, Frame>; onCancel: () => void; onApply: (images: { src: string; mobile: string; frames: Record<Mode, Frame> }) => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; frame: Frame } | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [mode, setMode] = useState<Mode>('desktop');
  const [frames, setFrames] = useState<Record<Mode, Frame>>(() => initialFrames || { desktop: initial(), mobile: initial() });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const frame = frames[mode];
  const crop = dimensions(size.width || 1, size.height || 1, ratios[mode], frame);
  const imageWidth = (size.width || 1) / crop.cropWidth * 100;
  const imageHeight = (size.height || 1) / crop.cropHeight * 100;
  const change = (next: Frame) => setFrames(current => ({ ...current, [mode]: next }));
  useEffect(() => { dialog.current?.showModal(); }, []);
  async function apply() {
    const img = image.current;
    if (!img || !size.width || !size.height) return;
    setBusy(true);
    try {
      const render = (kind: Mode) => {
        const box = dimensions(size.width, size.height, ratios[kind], frames[kind]);
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(1600, Math.max(1, Math.round(box.cropWidth)));
        canvas.height = Math.max(1, Math.round(canvas.width / ratios[kind]));
        const context = canvas.getContext('2d');
        if (!context) throw Error();
        context.drawImage(img, box.left, box.top, box.cropWidth, box.cropHeight, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', .88);
      };
      await onApply({ src: render('desktop'), mobile: render('mobile'), frames });
    } catch { setError('Не удалось сохранить исходную фотографию. Проверьте доступное место и попробуйте ещё раз.'); } finally { setBusy(false); }
  }
  return <dialog ref={dialog} className="article-photo-dialog" aria-labelledby="article-photo-title" onCancel={event => { event.preventDefault(); onCancel(); }}>
    <div className="article-photo-header"><div><h2 id="article-photo-title">Настроить фотографию</h2></div><div className="article-photo-actions"><button type="button" onClick={onCancel}>Отмена</button><button type="button" onClick={() => void apply()} disabled={!size.width || busy}>Сохранить</button></div></div>
    <div className="article-photo-tabs" role="group" aria-label="Вид экрана"><button type="button" aria-pressed={mode === 'desktop'} onClick={() => setMode('desktop')}>Компьютер</button><button type="button" aria-pressed={mode === 'mobile'} onClick={() => setMode('mobile')}>Телефон</button></div>
    <div className="article-photo-frame" ref={stage} style={{ aspectRatio: String(ratios[mode]) }} tabIndex={0} role="group" aria-label="Область фотографии. Перемещайте изображение мышью или стрелками клавиатуры" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY, frame }; }} onPointerMove={event => { if (!drag.current || !stage.current) return; const rect = stage.current.getBoundingClientRect(); change({ ...drag.current.frame, x: clamp(drag.current.frame.x - (event.clientX - drag.current.x) / rect.width / Math.max(.001, imageWidth / 100 - 1)), y: clamp(drag.current.frame.y - (event.clientY - drag.current.y) / rect.height / Math.max(.001, imageHeight / 100 - 1)) }); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onKeyDown={event => { const moves: Record<string, [number, number]> = { ArrowLeft: [.03, 0], ArrowRight: [-.03, 0], ArrowUp: [0, .03], ArrowDown: [0, -.03] }; if (moves[event.key]) { event.preventDefault(); const [x,y] = moves[event.key]; change({ ...frame, x: clamp(frame.x + x), y: clamp(frame.y + y) }); } }}>
      <img ref={image} src={src} alt="Предпросмотр фотографии" draggable={false} onLoad={event => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} onError={() => setError('Не удалось открыть фотографию. Выберите другой файл.')} style={{ width: `${imageWidth}%`, height: `${imageHeight}%`, left: `${-(imageWidth - 100) * frame.x}%`, top: `${-(imageHeight - 100) * frame.y}%` }} />
    </div>
    <label className="article-photo-zoom">Масштаб<input type="range" min="1" max="3" step="0.01" value={frame.zoom} onChange={event => change({ ...frame, zoom: Number(event.target.value) })} /></label>
    {error && <p role="alert" className="article-photo-error">{error}</p>}
  </dialog>;
}
