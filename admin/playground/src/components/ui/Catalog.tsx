import React, { useState } from 'react';
import { sections } from '../../sections';
import type { Category } from '../../drafts';
import { RevealCard } from './RevealCard';

export function useCatalogSelection() {
  const [ids, setIds] = useState<string[] | null>(null);
  return {
    active: ids !== null,
    ids: ids ?? [],
    start: () => setIds([]),
    reset: () => setIds(null),
    toggle: (id: string) =>
      setIds((current) =>
        current === null
          ? null
          : current.includes(id)
            ? current.filter((value) => value !== id)
            : [...current, id],
      ),
  };
}
type Selection = ReturnType<typeof useCatalogSelection>;

type HeaderProps = {
  category: Category;
  icon: React.ReactNode;
  children: React.ReactNode;
  selection: Selection;
  busy?: boolean;
  empty: boolean;
  onCancel?: () => void;
  onRemove: (ids: string[]) => void;
  onAdd: () => void;
};
export function CatalogHeader({
  category,
  icon,
  children,
  selection,
  busy,
  empty,
  onCancel,
  onRemove,
  onAdd,
}: HeaderProps) {
  const count = selection.ids.length;
  function cancel() {
    selection.reset();
    onCancel?.();
  }
  return (
    <div className="masters-heading">
      <div className="masters-title">
        {icon}
        <div>
          <h1>{sections[category].label}</h1>
          {children}
        </div>
      </div>
      <div className="masters-actions">
        {selection.active && (
          <button type="button" className="masters-cancel" onClick={cancel} disabled={busy}>
            Отмена
          </button>
        )}
        <button
          type="button"
          className="masters-delete"
          disabled={busy || (selection.active ? !count : empty)}
          onClick={() => (selection.active ? onRemove(selection.ids) : selection.start())}
        >
          Удалить{count > 0 && ` (${count})`}
        </button>
        <button
          type="button"
          className="masters-add"
          disabled={busy}
          onClick={() => {
            cancel();
            onAdd();
          }}
        >
          Добавить
        </button>
      </div>
    </div>
  );
}

type CardProps = {
  id: string;
  selection: Selection;
  label?: string;
  busy?: boolean;
  onOpen: () => void;
  children: React.ReactNode;
  variant?: 'article' | 'catalog';
};
export function CatalogCard({
  id,
  selection,
  label,
  busy,
  onOpen,
  children,
  variant = 'catalog',
}: CardProps) {
  const selected = selection.ids.includes(id);
  return (
    <button
      type="button"
      aria-label={label}
      disabled={busy}
      aria-pressed={selection.active ? selected : undefined}
      className={`master-card-button${variant === 'article' ? ' blog-editor__card-button' : ''}${selected ? ' is-selected' : ''}`}
      onClick={() => (selection.active ? selection.toggle(id) : onOpen())}
    >
      <RevealCard variant={variant}>{children}</RevealCard>
    </button>
  );
}
