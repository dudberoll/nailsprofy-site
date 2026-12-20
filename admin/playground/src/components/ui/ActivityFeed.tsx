import React, { useState } from 'react';
import { ExpandableDataRow, type DataRowItem } from './ExpandableDataRow';
import { defaultItems } from './activity-examples';
import { sections, filters } from '../../sections';
import { Palette } from './Palette';
import { Trash2 } from 'lucide-react';
import { SettleModal } from './SettleModal';
import { UndoToast } from './UndoToast';
import { deletePublications, publishDrafts, type Base, type Draft, type Publication } from '../../drafts';
import { sameContent } from '../../draft-content';
import './ActivityFeed.css';

const labels = {
  masters: { action: { create: 'новый мастер', update: 'изменён мастер', delete: 'удаление мастера' } },
  articles: { action: { create: 'новая статья', update: 'изменена статья', delete: 'удаление статьи' } },
  reviews: { action: { create: 'новый отзыв', update: 'изменён отзыв', delete: 'удаление отзыва' } },
  portfolio: { action: { create: 'новая работа', update: 'изменена работа', delete: 'удаление работы' } },
};
const fields: Record<string, string> = {
  title: 'Название или имя',
  name: 'Имя',
  level: 'Специализация',
  experience: 'Опыт',
  text: 'Текст',
  date: 'Дата статьи',
  category: 'Категория',
  rating: 'Оценка',
  body: 'Содержимое статьи',
  photo: 'Фотография',
  crop: 'Кадрирование',
  visible: 'Видимость',
};
const tableDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const detailTime = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

function formatDate(date: Date, formatter: Intl.DateTimeFormat) {
  return Number.isNaN(date.getTime()) ? '—' : formatter.format(date);
}

function draftRow(draft: Draft): DataRowItem {
  const label = labels[draft.category];
  const material = draft.value || draft.base;
  const title = material.title || material.name || draft.materialId;
  const updatedAt = new Date(draft.updatedAt);
  const details = {
    masters: [
      ['Имя', title],
      ['Специализация', material.level || '—'],
      ['Опыт', material.experience || '—'],
    ],
    articles: [
      ['Название', title],
      ['Раздел', 'блог'],
    ],
    reviews: [
      ['Имя', title],
      ['Раздел', 'отзывы'],
    ],
    portfolio: [
      ['Работа', title],
      ['Раздел', 'портфолио'],
    ],
  }[draft.category];
  const changes = Object.entries(fields)
    .filter(([key]) => !sameContent(draft.base?.[key], draft.value?.[key]))
    .map(([, name]) => name);
  return {
    id: draft.id,
    categoryInitial: sections[draft.category].initial,
    user: { name: label.action[draft.action], email: title },
    status: 'pending',
    date: formatDate(updatedAt, tableDate),
    draft: {
      canOpen: draft.value !== null,
      fields: [...details, ['Время', formatDate(updatedAt, detailTime)]],
      actions:
        draft.action === 'update'
          ? changes.length
            ? changes.map((field) => `Изменено: ${field}`)
            : ['Изменены данные материала']
          : [label.action[draft.action]],
    },
  };
}

export function ActivityFeed({
  onOpen,
  drafts = [],
  history = [],
  base,
  publishing = false,
  onPublication,
  onCancel,
  onOpenDraft,
}: {
  onOpen: (category: string) => void;
  drafts?: Draft[];
  history?: Publication[];
  base?: Base;
  publishing?: boolean;
  onPublication?: (row: Publication) => void;
  onCancel?: (drafts: Draft[]) => Promise<void>;
  onOpenDraft?: (draft: Draft) => void;
}) {
  const [examples, setExamples] = useState(defaultItems);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [category, setCategory] = useState('Все');
  const [confirmation, setConfirmation] = useState<'delete' | 'deploy' | null>(null);
  const [notice, setNotice] = useState<{ description: string; id: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // History is newest first. Only the current version of each material can be removed.
  const seen = new Set<string>();
  const currentRows = history.filter(row => {
    const key = row.category + ':' + row.materialId;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const items = [
    ...drafts
      .filter((draft) => Object.hasOwn(labels, draft.category))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(draftRow),
    ...currentRows.map((row): DataRowItem => ({
      id: row.id,
      categoryInitial: sections[row.category].initial,
      user: { name: row.label, email: row.title },
      date: formatDate(new Date(row.time), tableDate),
      status: row.action === 'delete' ? 'deleted' : 'active',
      removable: row.action !== 'delete' && base?.materials[row.category].some(item => item.id === row.materialId),
      publication: { ...row, fields: [...row.fields, ['Время', formatDate(new Date(row.time), detailTime)]] },
    })),
    ...examples,
  ];
  const filter = filters.find((section) => section.label === category);
  const visibleItems = filter ? items.filter((item) => item.categoryInitial === filter.initial) : items;
  const draftIds = visibleItems.filter((item) => item.status === 'pending').map((item) => item.id);
  const selectedDraftIds = draftIds.filter((id) => selectedIds.includes(id));
  const selectedActive = visibleItems.flatMap(item =>
    item.removable && item.publication && selectedIds.includes(item.id) ? [item.publication] : []);
  const deletingActive = selectedActive.length > 0;
  const selectedLocal = drafts.filter((item) => selectedDraftIds.includes(item.id));
  const selectedExamples = examples.filter((item) => selectedDraftIds.includes(item.id));
  const canPublish = selectedLocal.length > 0 && selectedExamples.length === 0;
  async function startPublish() {
    if (!canPublish || busy) return;
    setBusy(true);
    setError('');
    try {
      await publishDrafts(selectedLocal);
      setSelectedIds([]);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось запустить публикацию.');
    } finally {
      setBusy(false);
    }
  }

  const exampleDescription = Object.values(sections)
    .map((category) => {
      const count = selectedExamples.filter((item) => item.categoryInitial === category.initial).length;
      const form =
        count % 100 >= 11 && count % 100 <= 14
          ? 2
          : count % 10 === 1
            ? 0
            : count % 10 >= 2 && count % 10 <= 4
              ? 1
              : 2;
      return count ? `${count} ${category.forms[form]}` : null;
    })
    .filter(Boolean)
    .join(' · ');
  function close() {
    setConfirmation(null);
    setError('');
  }
  async function remove() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (deletingActive && base) {
        await deletePublications(selectedActive, base.base.commit);
        setSelectedIds([]);
        close();
        return;
      }
      if (selectedLocal.length) await onCancel?.(selectedLocal);
      setExamples((current) => current.filter((item) => !selectedDraftIds.includes(item.id)));
      setSelectedIds((current) => current.filter((id) => !selectedDraftIds.includes(id)));
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось отменить черновики.');
    } finally {
      setBusy(false);
    }
  }
  const descriptions = [
    selectedLocal.length
      ? confirmation === 'delete'
        ? `Отменяем локальные правки (${selectedLocal.length}).`
        : canPublish
          ? `Codex подготовит изменения (${selectedLocal.length}). Админка создаст коммит, отправит его в main на GitHub и опубликует сайт на VPS. Результат появится в уведомлениях.`
          : 'Чтобы опубликовать черновики, снимите выделение с примеров.'
      : '',
    selectedExamples.length ? `Демонстрационные записи: ${exampleDescription}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <section className="activity-feed__demo agent-ui" aria-label="Последние обновления">
      <h2 className="activity-feed__demo-title">Последние обновления</h2>
      <div className="activity-feed__toolbar">
        <Palette
          selected={category}
          onSelect={(next) => {
            setCategory(next);
            setSelectedIds([]);
          }}
        />
        <div className="palette activity-feed__actions" role="group" aria-label="Действия">
          <button
            type="button"
            className="palette__option activity-feed__delete"
            disabled={(!selectedDraftIds.length && !deletingActive) || busy || publishing}
            aria-label={deletingActive ? 'Удалить выбранное с сайта' : 'Удалить выбранные черновики'}
            onClick={() => setConfirmation('delete')}
          >
            <Trash2 aria-hidden="true" />
          </button>
          <button
            type="button"
            className="palette__option activity-feed__deploy"
            disabled={publishing || deletingActive || !draftIds.length || (selectedIds.length > 0 && !selectedDraftIds.length) || busy}
            onClick={() => {
              if (selectedIds.length || onOpenDraft) setConfirmation('deploy');
              else setSelectedIds(draftIds);
            }}
          >
            Deploy
          </button>
        </div>
      </div>
      <ExpandableDataRow
        defaultExpandedIds={defaultItems.slice(0, 1).map((item) => item.id)}
        onRowAction={(_, item) => {
          if (item.publication) return onPublication?.(item.publication);
          const draft = drafts.find((draft) => draft.id === item.id);
          if (draft) onOpenDraft?.(draft);
          else onOpen(item.categoryInitial || '');
        }}
        items={visibleItems}
        selectedIds={selectedIds}
        selectionKind={deletingActive ? 'published' : selectedDraftIds.length ? 'draft' : undefined}
        onToggleSelection={(id) => {
          setSelectedIds((current) =>
            current.includes(id) ? current.filter((selected) => selected !== id) : [...current, id],
          );
        }}
      />
      <SettleModal
        open={confirmation !== null}
        onClose={() => {
          if (!busy) close();
        }}
        title={
          confirmation === 'delete'
            ? deletingActive ? 'Удалить с сайта?' : 'Точно удаляем?'
            : selectedExamples.length
              ? 'Демонстрационные записи'
              : 'Опубликовать на сайте?'
        }
        description={
          confirmation === 'delete' && deletingActive
            ? <>Codex удалит выбранные материалы с сайта, создаст коммит, отправит его в GitHub и обновит VPS.
                <span className="activity-feed__removals">{selectedActive.map(row =>
                  <span key={row.id}>{sections[row.category].label} · {row.title}</span>)}</span>
              </>
            : confirmation === 'deploy' && !selectedIds.length
            ? 'Отметьте черновики в таблице и нажмите Deploy.'
            : descriptions
        }
      >
        {error && <p role="alert">{error}</p>}
        <button type="button" disabled={busy} onClick={close}>
          {confirmation === 'deploy' && !selectedExamples.length && !canPublish ? 'Закрыть' : 'Отмена'}
        </button>
        {confirmation === 'delete' && (
          <button
            type="button"
            disabled={busy || publishing || (!deletingActive && !selectedDraftIds.length)}
            className="settle-modal__danger"
            onClick={() => void remove()}
          >
            {deletingActive ? 'Удалить с сайта' : 'Удалить'}
          </button>
        )}
        {confirmation === 'deploy' && canPublish && (
          <button type="button" disabled={busy} onClick={() => void startPublish()}>
            Опубликовать на сайте
          </button>
        )}
        {confirmation === 'deploy' && selectedExamples.length > 0 && !selectedLocal.length && (
          <button
            type="button"
            onClick={() => {
              setNotice((current) => ({ description: exampleDescription, id: (current?.id || 0) + 1 }));
              close();
            }}
          >
            Показать демонстрацию
          </button>
        )}
      </SettleModal>
      {notice && (
        <UndoToast key={notice.id} description={notice.description} onDismiss={() => setNotice(null)} />
      )}
    </section>
  );
}
