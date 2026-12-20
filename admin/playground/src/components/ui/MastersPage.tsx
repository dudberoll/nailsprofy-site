import React, { useState } from 'react';
import { type Master } from './master';
import { MasterDialog, type MasterEditorProps } from './MasterDialog';
import { FawnIcon } from './FawnIcon';
import { CatalogHeader, CatalogCard, useCatalogSelection } from './Catalog';
export function MastersPage({
  items,
  commit,
  openId,
  onRemove,
  ...editor
}: MasterEditorProps & { commit: string; items: Master[]; openId?: string; onRemove: (ids: string[]) => Promise<void> }) {
  const allMasters = items.filter((master) => master.visible);
  const [editing, setEditing] = useState<Master | null | undefined>(() =>
    allMasters.find((item) => item.id === openId),
  );
  const [busy, setBusy] = useState(false);
  const selection = useCatalogSelection();
  const [deleteError, setDeleteError] = useState('');
  async function remove(selectedIds: string[]) {
    if (
      busy ||
      !selectedIds.length ||
      !window.confirm(`Удалить выбранных мастеров (${selectedIds.length}) в черновиках?`)
    )
      return;
    setBusy(true);
    try {
      await onRemove(selectedIds);
      selection.reset();
      setDeleteError('');
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Не удалось удалить мастеров.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="masters-page">
        <CatalogHeader
          category="masters"
          icon={<FawnIcon />}
          selection={selection}
          empty={!items.length}
          busy={busy}
          onCancel={() => setDeleteError('')}
          onRemove={remove}
          onAdd={() => {
            setEditing(null);
          }}
        >
          <p>{allMasters.length} мастеров</p>
        </CatalogHeader>
        {deleteError && (
          <p className="masters-delete-error" role="alert">
            {deleteError}
          </p>
        )}
        <div className="masters-grid">
          {allMasters.map((master) => (
            <CatalogCard
              key={master.id}
              id={master.id}
              selection={selection}
              busy={busy}
              onOpen={() => {
                setEditing(master);
              }}
            >
              <img src={master.photo.startsWith('/images/') ? master.photo + '?v=' + commit : master.photo} alt={master.title} />
              <div className="master-card-copy">
                <h2>{master.title}</h2>
                <p className="master-card-meta">{master.level}</p>
                {master.experience && <p className="master-card-meta">Опыт работы — {master.experience}</p>}
                <p>{master.text}</p>
              </div>
            </CatalogCard>
          ))}
        </div>
      </section>
      {editing !== undefined && (
        <MasterDialog {...editor} editing={editing} onClose={() => setEditing(undefined)} />
      )}
    </>
  );
}
