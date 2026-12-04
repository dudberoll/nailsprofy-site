import React, { useState } from 'react';
import { defaultItems, ExpandableDataRow } from './ExpandableDataRow';
import { Palette } from './Palette';
import { Trash2 } from 'lucide-react';
import { SettleModal } from './SettleModal';
import './ActivityFeed.css';

export function ActivityFeed({ events: _events }: { events: unknown[] }) {
  const [items, setItems] = useState(defaultItems);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deployReady, setDeployReady] = useState(false);
  const [confirmation, setConfirmation] = useState<'delete' | 'deploy' | null>(null);
  const draftIds = items.filter(item => item.status === 'pending').map(item => item.id);
  return <section className="activity-feed__demo agent-ui" aria-label="Последние обновления">
    <h2 className="activity-feed__demo-title">Последние обновления</h2>
    <div className="activity-feed__toolbar">
      <Palette />
      <div className="palette activity-feed__actions" role="group" aria-label="Действия">
        <button type="button" className="palette__option activity-feed__delete" disabled={!selectedIds.length} aria-label="Удалить выбранные строки" onClick={() => setConfirmation('delete')}><Trash2 aria-hidden="true" /></button>
        <button type="button" className="palette__option activity-feed__deploy" disabled={!draftIds.length} onClick={() => { if (deployReady) setConfirmation('deploy'); else { setSelectedIds(draftIds); setDeployReady(true); } }}>Deploy</button>
      </div>
    </div>
    <ExpandableDataRow items={items} selectedIds={selectedIds} onToggleSelection={id => { setDeployReady(false); setSelectedIds(current => current.includes(id) ? current.filter(selected => selected !== id) : [...current, id]); }} />
    <SettleModal open={confirmation !== null} onClose={() => setConfirmation(null)} title={confirmation === 'delete' ? 'Удалить выбранные строки?' : 'Опубликовать черновики?'} description={confirmation === 'delete' ? `Будет удалено строк: ${selectedIds.length}. Данные восстановятся после обновления страницы.` : `Выбрано черновиков: ${selectedIds.length}. Публикация пока не подключена к этому прототипу.`}>
      <button type="button" onClick={() => setConfirmation(null)}>Отмена</button>
      {confirmation === 'delete' && <button type="button" className="settle-modal__danger" onClick={() => { setItems(current => current.filter(item => !selectedIds.includes(item.id))); setSelectedIds([]); setDeployReady(false); setConfirmation(null); }}>Удалить</button>}
      {confirmation === 'deploy' && <button type="button" disabled>Опубликовать</button>}
    </SettleModal>
  </section>;
}
