import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { createEditor, Editor, Element, Transforms } from 'slate';
import { Editable, ReactEditor, Slate, useSlate, withReact } from 'slate-react';
import { HistoryEditor, withHistory } from 'slate-history';
import { parseArticleBody, serializeArticleBody } from './article-body.js';
import './article-editor.css';

const categories = ['Маникюр', 'Советы', 'Педикюр', 'Волосы', 'Брови'];

function renderElement({ attributes, children, element }) {
  if (element.type === 'heading-two') return <h2 {...attributes}>{children}</h2>;
  if (element.type === 'heading-three') return <h3 {...attributes}>{children}</h3>;
  if (element.type === 'bulleted-list') return <ul {...attributes}>{children}</ul>;
  if (element.type === 'list-item') return <li {...attributes}>{children}</li>;
  return <p {...attributes}>{children}</p>;
}

function renderLeaf({ attributes, children, leaf }) {
  let content = children;
  if (leaf.bold) content = <strong>{content}</strong>;
  if (leaf.italic) content = <em>{content}</em>;
  return <span {...attributes}>{content}</span>;
}

function isBlockActive(editor, type) {
  return [...Editor.nodes(editor, {
    match: node => Element.isElement(node) && node.type === type,
    mode: 'lowest',
  })].length > 0;
}

function toggleMark(editor, mark) {
  if (Editor.marks(editor)?.[mark]) Editor.removeMark(editor, mark);
  else Editor.addMark(editor, mark, true);
}

function toggleBlock(editor, type) {
  if (type === 'bulleted-list') {
    if (isBlockActive(editor, type)) {
      Transforms.unwrapNodes(editor, { match: node => Element.isElement(node) && node.type === type, split: true });
      Transforms.setNodes(editor, { type: 'paragraph' }, { match: node => Element.isElement(node) && node.type === 'list-item' });
      return;
    }
    Transforms.setNodes(editor, { type: 'list-item' }, {
      match: node => Element.isElement(node) && !['bulleted-list', 'list-item'].includes(node.type),
    });
    Transforms.wrapNodes(editor, { type, children: [] }, {
      match: node => Element.isElement(node) && node.type === 'list-item',
      split: true,
    });
    return;
  }

  Transforms.unwrapNodes(editor, { match: node => Element.isElement(node) && node.type === 'bulleted-list', split: true });
  Transforms.setNodes(editor, { type: isBlockActive(editor, type) ? 'paragraph' : type }, {
    match: node => Element.isElement(node) && node.type !== 'bulleted-list',
  });
}

function ToolbarButton({ label, symbol, active = false, toggle = false, disabled = false, onActivate }) {
  return <button
    type="button"
    className="article-editor__tool"
    aria-label={label}
    aria-pressed={toggle ? active : undefined}
    title={label}
    disabled={disabled}
    onMouseDown={event => event.preventDefault()}
    onClick={onActivate}
  >{symbol}</button>;
}

function FormattingToolbar({ disabled }) {
  const editor = useSlate();
  const marks = Editor.marks(editor) || {};
  const canUndo = editor.history.undos.length > 0;
  const canRedo = editor.history.redos.length > 0;
  const prepareAction = action => {
    if (!editor.selection) {
      Transforms.select(editor, Editor.start(editor, []));
      ReactEditor.focus(editor);
    }
    action();
  };

  return <div className="article-editor__toolbar" role="toolbar" aria-label="Форматирование текста">
    <div className="article-editor__tool-group" aria-label="Стиль абзаца">
      <ToolbarButton label="Обычный текст" symbol="¶" active={isBlockActive(editor, 'paragraph')} toggle disabled={disabled} onActivate={() => prepareAction(() => toggleBlock(editor, 'paragraph'))} />
      <ToolbarButton label="Заголовок 2" symbol="H₂" active={isBlockActive(editor, 'heading-two')} toggle disabled={disabled} onActivate={() => prepareAction(() => toggleBlock(editor, 'heading-two'))} />
      <ToolbarButton label="Заголовок 3" symbol="H₃" active={isBlockActive(editor, 'heading-three')} toggle disabled={disabled} onActivate={() => prepareAction(() => toggleBlock(editor, 'heading-three'))} />
    </div>
    <span className="article-editor__tool-separator" aria-hidden="true" />
    <div className="article-editor__tool-group" aria-label="Оформление текста">
      <ToolbarButton label="Полужирный" symbol={<strong>Ж</strong>} active={Boolean(marks.bold)} toggle disabled={disabled} onActivate={() => prepareAction(() => toggleMark(editor, 'bold'))} />
      <ToolbarButton label="Курсив" symbol={<em>К</em>} active={Boolean(marks.italic)} toggle disabled={disabled} onActivate={() => prepareAction(() => toggleMark(editor, 'italic'))} />
      <ToolbarButton label="Маркированный список" symbol="• ≡" active={isBlockActive(editor, 'bulleted-list')} toggle disabled={disabled} onActivate={() => prepareAction(() => toggleBlock(editor, 'bulleted-list'))} />
    </div>
    <span className="article-editor__tool-separator" aria-hidden="true" />
    <div className="article-editor__tool-group" aria-label="История правок">
      <ToolbarButton label="Отменить действие" symbol="↶" disabled={disabled || !canUndo} onActivate={() => prepareAction(() => HistoryEditor.undo(editor))} />
      <ToolbarButton label="Повторить действие" symbol="↷" disabled={disabled || !canRedo} onActivate={() => prepareAction(() => HistoryEditor.redo(editor))} />
    </div>
  </div>;
}

export default function ArticleEditor({ item, form, saving, dirty, saved, onChange, onBack, onDiscard, onSubmit }) {
  const editor = useMemo(() => withReact(withHistory(createEditor())), []);
  const initialValue = useMemo(() => parseArticleBody(form.body), []);
  const formRef = useRef(null);
  const titleRef = useRef(null);

  useLayoutEffect(() => {
    const root = formRef.current;
    const workspace = root?.closest('.np-workspace');
    if (!root || !workspace) return undefined;
    const setAvailableHeight = () => {
      const rootRect = root.getBoundingClientRect();
      const workspaceRect = workspace.getBoundingClientRect();
      const top = rootRect.top - workspaceRect.top + workspace.scrollTop;
      root.style.setProperty('--article-editor-min-height', `${Math.max(300, workspace.clientHeight - top)}px`);
    };
    setAvailableHeight();
    const observer = new ResizeObserver(setAvailableHeight);
    observer.observe(workspace);
    window.addEventListener('resize', setAvailableHeight);
    return () => { observer.disconnect(); window.removeEventListener('resize', setAvailableHeight); };
  }, []);

  useLayoutEffect(() => {
    const title = titleRef.current;
    if (!title) return;
    const resizeTitle = () => {
      title.style.height = 'auto';
      title.style.height = `${title.scrollHeight}px`;
    };
    resizeTitle();
    window.addEventListener('resize', resizeTitle);
    return () => window.removeEventListener('resize', resizeTitle);
  }, [form.title]);

  function handleKeyDown(event) {
    const modifier = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    if (modifier && key === 'b') { event.preventDefault(); toggleMark(editor, 'bold'); }
    else if (modifier && key === 'i') { event.preventDefault(); toggleMark(editor, 'italic'); }
    else if (modifier && key === 'z') {
      event.preventDefault();
      if (event.shiftKey) HistoryEditor.redo(editor);
      else HistoryEditor.undo(editor);
    } else if (modifier && key === 'y') { event.preventDefault(); HistoryEditor.redo(editor); }
    else if (event.key === 'Enter') {
      const [item] = Editor.nodes(editor, { match: node => Element.isElement(node) && node.type === 'list-item' });
      if (item && Editor.string(editor, item[1]) === '') {
        event.preventDefault();
        Transforms.unwrapNodes(editor, { match: node => Element.isElement(node) && node.type === 'bulleted-list', split: true });
        Transforms.setNodes(editor, { type: 'paragraph' }, { match: node => Element.isElement(node) && node.type === 'list-item' });
      }
    }
  }

  function handlePaste(event) {
    const pastedText = event.clipboardData?.getData('text/plain');
    if (typeof pastedText !== 'string') return;
    event.preventDefault();
    if (!pastedText) return;
    const normalized = pastedText.replace(/\r\n?/g, '\n');
    Transforms.insertFragment(editor, parseArticleBody(normalized.split('\n')));
  }

  return <form className="article-editor" ref={formRef} onSubmit={event => { event.preventDefault(); onSubmit(); }}>
    <div className="article-editor__topbar">
      <button className="article-editor__back" type="button" onClick={onBack} disabled={saving}>← <span>К статьям</span></button>
      <div className="article-editor__actions">
        {saved && <span className="article-editor__saved" role="status">Черновик сохранён</span>}
        <button className="article-editor__discard" type="button" disabled={!dirty || saving} onClick={onDiscard}>Отменить</button>
        <button className="article-editor__save" type="submit" disabled={saving || (!dirty && Boolean(item.documentId))}>{saving ? 'Сохраняем…' : 'Сохранить черновик'}</button>
      </div>
    </div>

    <div className="article-editor__canvas">
      <label className="article-editor__title-label">
        <span className="article-editor__sr-only">Заголовок</span>
        <textarea className="article-editor__title" ref={titleRef} required rows="1" value={form.title} onChange={event => onChange('title', event.target.value)} disabled={saving} placeholder="Заголовок статьи" />
      </label>
      <label className="article-editor__description-label">
        <span className="article-editor__sr-only">Краткое описание</span>
        <textarea className="article-editor__description" rows="2" value={form.text} onChange={event => onChange('text', event.target.value)} disabled={saving} placeholder="Краткое описание статьи" />
      </label>
      <label className="article-editor__category">
        <span>Категория</span>
        <select value={form.category} onChange={event => onChange('category', event.target.value)} disabled={saving}>{categories.map(category => <option key={category}>{category}</option>)}</select>
      </label>

      <section className="article-editor__body" aria-label="Содержимое статьи">
        <Slate editor={editor} initialValue={initialValue} onChange={value => {
          if (editor.operations.some(operation => operation.type !== 'set_selection')) onChange('body', serializeArticleBody(value));
        }}>
          <Editable
            className="article-editor__document"
            aria-label="Текст статьи"
            role="textbox"
            aria-multiline="true"
            readOnly={saving}
            spellCheck
            renderElement={renderElement}
            renderLeaf={renderLeaf}
            placeholder="Начните писать…"
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
          />
          <FormattingToolbar disabled={saving} />
        </Slate>
      </section>
    </div>
  </form>;
}
