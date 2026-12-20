import React, { useEffect, useMemo, useRef } from 'react';
import { createEditor, Editor, Element, Transforms } from 'slate';
import { Editable, ReactEditor, Slate, useSlate, withReact } from 'slate-react';
import { HistoryEditor, withHistory } from 'slate-history';
import { parseImageSet, serializeImage } from './article-image';
import { parseArticleBody, serializeArticleBody } from './article-body.js';

export function parseBody(body) {
  const blocks = [];
  let normal = [];
  let ordered = [];
  const flushNormal = () => { if (normal.length) blocks.push(...parseArticleBody(normal)); normal = []; };
  const flushOrdered = () => { if (ordered.length) { const items = parseArticleBody(ordered.map(line => line.replace(/^\d+\. /, '- ')))[0].children; items.forEach((item, index) => { item.orderedPrefix = ordered[index].match(/^\d+\. /)[0]; }); blocks.push({ type: 'numbered-list', children: items }); } ordered = []; };
  body.forEach(line => { const image = parseImageSet(line); if (image) { flushNormal(); flushOrdered(); blocks.push({ type: 'image', ...image, children: [{ text: '' }] }); } else if (/^\d+\. /.test(line)) { flushNormal(); ordered.push(line); } else { flushOrdered(); normal.push(line); } });
  flushNormal(); flushOrdered();
  return blocks.length ? blocks : parseArticleBody([]);
}
function serializeBody(blocks) {
  return blocks.flatMap(block => block.type === 'image' ? [serializeImage(block.src, block.mobile, block.originalId, block.frames)] : block.type === 'numbered-list' ? serializeArticleBody([{ ...block, type: 'bulleted-list' }]).map((line, index) => `${block.children[index].orderedPrefix || `${index + 1}. `}${line.slice(2)}`) : serializeArticleBody([block]));
}
function ImageBlock({ attributes, children, element, drag, onEditImage }) {
  const editor = useSlate();
  const path = ReactEditor.findPath(editor, element);
  const move = direction => { const index = path[0] + direction; if (index >= 0 && index < editor.children.length) Transforms.moveNodes(editor, { at: path, to: [index] }); };
  const edit = () => onEditImage?.(element, images => { const path = ReactEditor.findPath(editor, element); Transforms.setNodes(editor, images, { at: path }); });
  return <div {...attributes} className="article-image-block"><div contentEditable={false}><img src={element.src} alt="Фото в статье" draggable onDoubleClick={onEditImage ? edit : undefined} onDragStart={event => drag.start(event, element)} onDragEnd={drag.end} /><div className="article-image-actions"><button type="button" aria-label="Переместить фото выше" disabled={path[0] === 0} onClick={() => move(-1)}>↑</button><button type="button" aria-label="Переместить фото ниже" disabled={path[0] === editor.children.length - 1} onClick={() => move(1)}>↓</button>{onEditImage && <button type="button" onClick={edit}>Редактировать</button>}<button type="button" aria-label="Удалить фото" onClick={() => Transforms.removeNodes(editor, { at: path })}>Удалить фото</button></div></div>{children}</div>;
}
function renderElement({ attributes, children, element }, drag, onEditImage) {
  if (element.type === 'image') return <ImageBlock attributes={attributes} element={element} drag={drag} onEditImage={onEditImage}>{children}</ImageBlock>;
  if (element.type === 'heading-two') return <h3 {...attributes}>{children}</h3>;
  if (element.type === 'heading-three') return <h4 {...attributes}>{children}</h4>;
  if (element.type === 'bulleted-list') return <ul {...attributes}>{children}</ul>;
  if (element.type === 'numbered-list') return <ol {...attributes}>{children}</ol>;
  if (element.type === 'list-item') return <li {...attributes}>{children}</li>;
  return <p {...attributes}>{children}</p>;
}
function renderLeaf({ attributes, children, leaf }) { let content = children; if (leaf.bold) content = <strong>{content}</strong>; if (leaf.italic) content = <em>{content}</em>; return <span {...attributes}>{content}</span>; }
const isList = node => Element.isElement(node) && ['bulleted-list', 'numbered-list'].includes(node.type);
const isTextBlock = node => Element.isElement(node) && node.type !== 'image' && !isList(node);
const isListItem = node => Element.isElement(node) && node.type === 'list-item';
function active(editor, type) { return [...Editor.nodes(editor, { match: node => Element.isElement(node) && node.type === type, mode: 'lowest' })].length > 0; }
function toggleBlock(editor, type) {
  const wasActive = active(editor, type);
  Editor.withoutNormalizing(editor, () => {
    Transforms.unwrapNodes(editor, { match: isList, split: true });
    if (!['bulleted-list', 'numbered-list'].includes(type) || wasActive) {
      Transforms.setNodes(editor, { type: wasActive ? 'paragraph' : type }, { match: isTextBlock });
      return;
    }

    Transforms.setNodes(editor, { type: 'list-item' }, { match: isTextBlock });
    const groups = [];
    for (const [, [index]] of Editor.nodes(editor, { match: isListItem })) {
      const group = groups.at(-1);
      if (group && group.end + 1 === index) group.end = index;
      else groups.push({ start: index, end: index });
    }
    // Wrap each side of an image independently so the image stays a top-level block.
    for (const { start, end } of groups.reverse()) {
      Transforms.wrapNodes(editor, { type, children: [] }, { at: Editor.range(editor, [start], [end]), match: isListItem });
    }
  });
}
function Toolbar() {
  const editor = useSlate();
  const marks = Editor.marks(editor) || {};
  const act = fn => { if (!editor.selection) { Transforms.select(editor, Editor.start(editor, [])); ReactEditor.focus(editor); } fn(); };
  const button = (label, symbol, onClick, pressed, disabled = false) => <button key={label} type="button" title={label} aria-label={label} aria-pressed={pressed} disabled={disabled} onMouseDown={event => event.preventDefault()} onClick={() => act(onClick)}>{symbol}</button>;
  return <div className="master-floating-actions article-format-toolbar" role="toolbar" aria-label="Форматирование текста">
    {button('Обычный текст', '¶', () => toggleBlock(editor, 'paragraph'), active(editor, 'paragraph'))}
    {button('Заголовок 2', 'H₂', () => toggleBlock(editor, 'heading-two'), active(editor, 'heading-two'))}
    {button('Заголовок 3', 'H₃', () => toggleBlock(editor, 'heading-three'), active(editor, 'heading-three'))}
    {button('Полужирный', <strong>Ж</strong>, () => marks.bold ? Editor.removeMark(editor, 'bold') : Editor.addMark(editor, 'bold', true), Boolean(marks.bold))}
    {button('Курсив', <em>К</em>, () => marks.italic ? Editor.removeMark(editor, 'italic') : Editor.addMark(editor, 'italic', true), Boolean(marks.italic))}
    {button('Маркированный список', '• ≡', () => toggleBlock(editor, 'bulleted-list'), active(editor, 'bulleted-list'))}
    {button('Нумерованный список', '1. ≡', () => toggleBlock(editor, 'numbered-list'), active(editor, 'numbered-list'))}
    {button('Отменить действие', '↶', () => HistoryEditor.undo(editor), undefined, !editor.history.undos.length)}
    {button('Повторить действие', '↷', () => HistoryEditor.redo(editor), undefined, !editor.history.redos.length)}
  </div>;
}
export function ArticleDocument({ body, onChange, pendingImage, onImageInserted, onEditImage }) {
  const editor = useMemo(() => { const instance = withReact(withHistory(createEditor())); const isVoid = instance.isVoid; instance.isVoid = element => element.type === 'image' || isVoid(element); return instance; }, []);
  const initialValue = useMemo(() => parseBody(body), []);
  const dragRef = useRef(null);
  const frameRef = useRef(0);
  const markerRef = useRef(null);
  const hideMarker = () => { if (markerRef.current) markerRef.current.style.display = 'none'; };
  const stopDrag = () => { if (dragRef.current?.track) document.removeEventListener('dragover', dragRef.current.track); if (dragRef.current?.cancel) document.removeEventListener('keydown', dragRef.current.cancel, true); cancelAnimationFrame(frameRef.current); dragRef.current?.sourceElement?.classList.remove('article-image-block--dragging'); dragRef.current?.source?.unref(); dragRef.current?.preview?.remove(); dragRef.current = null; hideMarker(); };
  useEffect(() => () => { stopDrag(); }, []);
  const drag = {
    start(event, element) {
      event.stopPropagation();
      const preview = document.createElement('canvas'); preview.width = 40; preview.height = 40;
      const context = preview.getContext('2d'); context.fillStyle = '#222'; context.fillRect(0, 0, 40, 40);
      try { context.drawImage(event.currentTarget, 0, 0, 40, 40); } catch { /* Keep a small fallback icon. */ }
      Object.assign(preview.style, { position: 'fixed', left: '-1000px', top: '0', borderRadius: '8px' }); document.body.appendChild(preview);
      event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', 'article-image'); event.dataTransfer.setDragImage(preview, 20, 20);
      const dialog = event.currentTarget.closest('dialog');
      const track = e => { if (dragRef.current) dragRef.current.y = e.clientY; }; const cancel = e => { if (e.key === 'Escape' && dragRef.current) dragRef.current.cancelled = true; }; document.addEventListener('dragover', track); document.addEventListener('keydown', cancel, true);
      dragRef.current = { track, cancel, source: Editor.pathRef(editor, ReactEditor.findPath(editor, element)), sourceElement: event.currentTarget.closest('.article-image-block'), preview, dialog, y: event.clientY };
      requestAnimationFrame(() => { dragRef.current?.sourceElement?.classList.add('article-image-block--dragging'); });
      const scroll = () => { const state = dragRef.current; if (!state) return; const rect = state.dialog?.getBoundingClientRect(); if (rect && state.y >= rect.top && state.y <= rect.bottom) { const edge = 80; if (state.y < rect.top + edge) state.dialog.scrollTop -= Math.ceil((rect.top + edge - state.y) / 5); else if (state.y > rect.bottom - edge) state.dialog.scrollTop += Math.ceil((state.y - rect.bottom + edge) / 5); } frameRef.current = requestAnimationFrame(scroll); };
      frameRef.current = requestAnimationFrame(scroll);
    },
    end(event) {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (dragRef.current && !dragRef.current.cancelled && target && ReactEditor.toDOMNode(editor, editor).contains(target)) drop({ nativeEvent: { target, clientX: event.clientX, clientY: event.clientY }, clientY: event.clientY, preventDefault() {}, stopPropagation() {} });
      else stopDrag();
    },
  };
  const dragOver = event => {
    if (!dragRef.current) return;
    dragRef.current.y = event.clientY;
    event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move';
    try { const range = ReactEditor.findEventRange(editor, event.nativeEvent); const rect = ReactEditor.toDOMRange(editor, range).getBoundingClientRect(); if (rect.height && markerRef.current) Object.assign(markerRef.current.style, { display: 'block', left: `${rect.left}px`, top: `${rect.top}px`, height: `${rect.height}px` }); } catch { hideMarker(); }
  };
  const drop = event => {
    if (!dragRef.current) return;
    event.preventDefault(); event.stopPropagation();
    try {
      const range = ReactEditor.findEventRange(editor, event.nativeEvent);
      const point = range.anchor; const blockPath = [point.path[0]];
      const source = dragRef.current.source;
      if (!source.current || source.current[0] === blockPath[0]) { stopDrag(); return; }
      const block = editor.children[blockPath[0]];
      let target = blockPath[0];
      if (block.type === 'image') { const rect = ReactEditor.toDOMNode(editor, block).getBoundingClientRect(); if (event.clientY > rect.top + rect.height / 2) target++; }
      else if (Editor.isEnd(editor, point, blockPath)) target++;
      else if (!Editor.isStart(editor, point, blockPath)) { Transforms.splitNodes(editor, { at: point, match: node => editor.children.includes(node) }); target++; }
      const from = source.current?.[0];
      if (from != null) { if (from < target) target--; if (from !== target) Transforms.moveNodes(editor, { at: [from], to: [target] }); }
    } finally { stopDrag(); }
  };
  useEffect(() => { if (!pendingImage) return; const index = editor.selection ? editor.selection.anchor.path[0] + 1 : editor.children.length; Transforms.insertNodes(editor, { type: 'image', ...(typeof pendingImage === 'string' ? { src: pendingImage } : pendingImage), children: [{ text: '' }] }, { at: [index] }); onImageInserted(); }, [pendingImage, editor, onImageInserted]);
  return <Slate editor={editor} initialValue={initialValue} onChange={value => { if (editor.operations.some(operation => operation.type !== 'set_selection')) onChange(serializeBody(value)); }}><Editable className="blog-editor__body blog-editor__editable" aria-label="Текст статьи" placeholder="Начните писать статью…" role="textbox" aria-multiline="true" renderElement={props => renderElement(props, drag, onEditImage)} renderLeaf={renderLeaf} onDragOver={dragOver} onDrop={drop} spellCheck onKeyDown={event => { const modifier = event.metaKey || event.ctrlKey; if (modifier && ['b', 'i'].includes(event.key.toLowerCase())) { event.preventDefault(); const mark = event.key.toLowerCase() === 'b' ? 'bold' : 'italic'; Editor.marks(editor)?.[mark] ? Editor.removeMark(editor, mark) : Editor.addMark(editor, mark, true); } else if (event.key === 'Enter') { const [item] = Editor.nodes(editor, { match: node => Element.isElement(node) && node.type === 'list-item' }); if (item && Editor.string(editor, item[1]) === '') { event.preventDefault(); Transforms.unwrapNodes(editor, { match: isList, split: true }); Transforms.setNodes(editor, { type: 'paragraph' }, { match: node => Element.isElement(node) && node.type === 'list-item' }); } } }} /><span ref={markerRef} className="article-drag-marker" style={{ display: 'none' }} aria-hidden="true" /><Toolbar /></Slate>;
}
