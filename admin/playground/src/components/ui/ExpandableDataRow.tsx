'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronRight,
  ArrowUpRight,
  Copy,
  Check
} from 'lucide-react';
import { cn, copyToClipboard } from '../../lib/utils';
import { motionTransitions } from '../../lib/motion-tokens';
import { exampleDetails } from './activity-examples';
import type { Publication } from '../../drafts';
import { Checkbox } from './checkbox';

export interface DataRowItem {
  id: string;
  categoryInitial?: string;
  user: {
    name: string;
    email: string;
  };
  status: 'active' | 'pending' | 'deleted';
  date: string;
  publication?: Publication;
  removable?: boolean;
  draft?: { canOpen: boolean; fields: string[][]; actions: string[] };

}

export interface ExpandableDataRowProps {
  /** Array of row items */
  items: DataRowItem[];
  /** Allow multiple open rows simultaneously */
  allowMultiple?: boolean;
  /** Initial expanded row IDs */
  defaultExpandedIds?: string[];
  /** Loading skeleton state */
  isLoading?: boolean;
  /** Custom action callback */
  onRowAction?: (action: string, row: DataRowItem) => void;
  selectedIds?: string[];
  selectionKind?: 'published' | 'draft';
  onToggleSelection?: (id: string) => void;
}

export const ExpandableDataRow: React.FC<ExpandableDataRowProps> = ({
  items,
  allowMultiple = false,
  defaultExpandedIds = [],
  isLoading = false,
  onRowAction,
  selectedIds = [],
  selectionKind,
  onToggleSelection,
}) => {
  const [expandedIds, setExpandedIds] = useState<string[]>(defaultExpandedIds);
  const [copyError, setCopyError] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [draftsFirst, setDraftsFirst] = useState(false);
  const sortedItems = draftsFirst ? [...items].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending')) : items;

  const toggleRow = (id: string) => {
    if (allowMultiple) {
      setExpandedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    } else {
      setExpandedIds((prev) => (prev.includes(id) ? [] : [id]));
    }
  };

  const handleCopyDetails = async (text: string, id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await copyToClipboard(text);
      setCopyError(false);
    } catch {
      setCopiedId(null);
      setCopyError(true);
      return;
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getStatusBadge = (status: DataRowItem['status']) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-mono border border-emerald-500/20">
            <span className="w-1 h-1 rounded-full bg-emerald-400" />
            Active
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[10px] font-mono border border-amber-500/20">
            <span className="w-1 h-1 rounded-full bg-amber-400" />
            Draft
          </span>
        );
      case 'deleted':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-neutral-500/10 text-[#A1A1A1] text-[10px] font-mono border border-neutral-500/20">
            <span className="w-1 h-1 rounded-full bg-[#808080]" />
            Deleted
          </span>
        );

    }
  };

  if (isLoading) {
    return (
      <div className={cn('w-full rounded-xl border border-[#1F1F1F] bg-[#0E0E0E] p-4 space-y-3' )}>
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-12 rounded-lg bg-[#141414] animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className={cn('w-full rounded-xl border border-[#1F1F1F] bg-[#0E0E0E] overflow-hidden select-none font-sans' )}>
      {/* Desktop Table Header (hidden on mobile) */}
      <div className="activity-feed__table-header hidden md:flex border-b border-[#1F1F1F] text-[11px] font-mono text-[#6B6B6B] bg-[#141414]">
        {onToggleSelection && <span className="activity-feed__selection-spacer" />}
        <div className={cn('grid flex-1 grid-cols-12 gap-4 px-5 py-3', onToggleSelection && 'activity-feed__columns')}>
        <div className={cn('col-span-7', onToggleSelection && 'activity-feed__action-heading')}>Action</div>
        <div className="col-span-2"><button type="button" className="activity-feed__sort focus-ring" onClick={() => setDraftsFirst(current => !current)} aria-pressed={draftsFirst} aria-label="Сначала черновики">Status</button></div>
        <div className="col-span-2">Date Added</div>
        <div className="col-span-1 text-right">Details</div>
        </div>
      </div>

      {copyError && <p role="alert">Не удалось скопировать данные. Проверьте доступ к буферу обмена.</p>}
      <div className="divide-y divide-[#1F1F1F]">
        {sortedItems.map((item) => {
          const isExpanded = expandedIds.includes(item.id);
          const subtitle = Array.from(item.user.email);
          const shortSubtitle = subtitle.length > 30 ? `${subtitle.slice(0, 30).join('').trimEnd()}...` : item.user.email;
          const {fields, actions} = item.publication ?? item.draft ?? exampleDetails(item);
          const commitUrl = item.publication && 'https://github.com/dudberoll/nailsprofy-site/commit/' + item.publication.commit;
          const copyText = [item.publication ? (item.status === 'deleted' ? 'Удалено' : 'Опубликовано') : item.draft ? 'Локальный черновик' : 'Пример изменения', item.user.name, ...fields.map(([label, value]) => `${label}: ${value}`), ...actions.map(action => `- ${action}`), ...(commitUrl ? ['Commit: ' + item.publication?.commit, commitUrl] : [])].join('\n');


          return (
            <div key={item.id} className="transition-colors hover:bg-[#141414]/60">
              {/* Row Header Target */}
              <div className="flex items-center">
              {onToggleSelection && (item.publication && !item.removable ? <span className="activity-feed__selection-spacer" /> : <Checkbox
                className="activity-feed__checkbox"
                disabled={selectionKind && (selectionKind === 'published') !== Boolean(item.publication)}
                aria-label={item.publication ? `Выбрать для удаления с сайта: ${item.user.email}` : `Выбрать ${item.user.name}`} checked={selectedIds.includes(item.id)} onCheckedChange={() => onToggleSelection(item.id)} />)}
              <button
                type="button"
                onClick={() => toggleRow(item.id)}
                className={cn('w-full text-left p-3.5 sm:px-5 sm:py-3.5 focus-ring block cursor-pointer', onToggleSelection && 'activity-feed__row-button')}
                aria-expanded={isExpanded}
              >
                {/* Desktop layout */}
                <div className="hidden md:grid grid-cols-12 gap-4 items-center">
                  <div className="col-span-7 flex items-center gap-3">
                    <motion.div
                      animate={{ rotate: isExpanded ? 90 : 0 }}
                      transition={motionTransitions.springSnappy}
                      className="text-[#525252]"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </motion.div>

                    <div className="w-7 h-7 rounded-full bg-[#141414] border border-[#1F1F1F] flex items-center justify-center text-[11px] font-medium text-[#FAFAFA] shrink-0">
                      {item.categoryInitial || item.user.name.slice(0, 1).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#FAFAFA] truncate">{item.user.name}</p>
                      <p className="text-[11px] text-[#6B6B6B] truncate font-mono" title={item.user.email}>{shortSubtitle}</p>
                    </div>
                  </div>

                  <div className="col-span-2">{getStatusBadge(item.status)}</div>

                  <div className="col-span-2 text-xs font-mono text-[#6B6B6B] whitespace-nowrap">
                    {item.date}
                  </div>

                  <div className="col-span-1 flex justify-end">
                    <span className="text-[11px] font-mono text-[#525252] hover:text-white transition-colors">
                      {isExpanded ? 'Hide' : 'View'}
                    </span>
                  </div>
                </div>

                {/* Mobile Responsive Card layout */}
                <div className="md:hidden flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#141414] border border-[#1F1F1F] flex items-center justify-center text-xs font-medium text-[#FAFAFA] shrink-0">
                      {item.categoryInitial || item.user.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-medium text-[#FAFAFA] truncate">{item.user.name}</p>
                        {getStatusBadge(item.status)}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-mono text-[#6B6B6B]">
                        <span className="truncate" title={item.user.email}>{shortSubtitle}</span>
                      </div>
                    </div>
                  </div>

                  <motion.div
                    animate={{ rotate: isExpanded ? 90 : 0 }}
                    transition={motionTransitions.springSnappy}
                    className="text-[#525252] shrink-0 p-1"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </motion.div>
                </div>
              </button>
              </div>

              {/* Smooth Unfolding Expansion Container (Minimal & Calm) */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={motionTransitions.springGentle}
                    className="overflow-hidden bg-[#141414]/40 border-t border-[#1F1F1F]"
                  >
                    <div className="p-4 sm:p-5 sm:pl-12 space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">
                          <div className="md:col-span-5 space-y-3">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B6B6B] block">Data</span>
                            <div className="space-y-2 text-xs">
                              {fields.map(([label, value], index) => (
                                <div key={label} className="flex items-center justify-between gap-3 py-1 border-b border-[#1F1F1F]/60"><span className="text-[#6B6B6B]">{label}</span><span className={cn("text-right break-words min-w-0", index === 0 ? "text-[#FAFAFA] font-medium" : "text-[#A1A1A1]")}>{value}</span></div>
                              ))}
                            </div>
                          </div>
                          <div className="md:col-span-4 space-y-3">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B6B6B] block">Recent Activity</span>
                            <div className="space-y-2.5">{actions.map(action => <div key={action} className="flex items-start gap-2.5 text-xs"><span className="w-1.5 h-1.5 rounded-full bg-[#6B6B6B] mt-1.5 shrink-0" /><p className="text-[#FAFAFA] text-[11px] leading-relaxed">{action}</p></div>)}</div>
                          </div>
                          <div className="md:col-span-3 flex flex-col justify-between space-y-4">
                            <div className="space-y-2">
                              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B6B6B] block">Actions</span>
                              <button type="button" onClick={e => handleCopyDetails(copyText, item.id, e)} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#141414] hover:bg-[#171717] border border-[#1F1F1F] text-xs text-[#A1A1A1] hover:text-[#FAFAFA] transition-colors focus-ring cursor-pointer"><span>Copy</span>{copiedId === item.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-[#6B6B6B]" />}</button>
                              <button type="button" disabled={item.draft?.canOpen === false || !onRowAction} title={item.publication ? "Открыть изменение" : item.draft ? "Открыть материал" : "Открыть пример материала"} onClick={() => onRowAction?.('open', item)} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#141414] border border-[#1F1F1F] text-xs text-[#A1A1A1] hover:text-[#FAFAFA] focus-ring disabled:cursor-not-allowed disabled:opacity-50"><span>{item.publication && item.status === 'deleted' ? 'Изменение' : ({ М: 'Profile', Б: 'Article', О: 'Review', П: 'Work' } as Record<string, string>)[item.categoryInitial || ''] || 'Profile'}</span><ArrowUpRight className="w-3 h-3" /></button>
                            </div>
                            <div className="text-[10px] font-mono text-[#6B6B6B] pt-2 border-t border-[#1F1F1F]/60">{item.publication ? <a className="activity-feed__commit" href={commitUrl} target="_blank" rel="noopener noreferrer" title={item.publication.commit}>Commit: {item.publication.commit.slice(0, 7)}</a> : item.draft ? "Сохранено в папке проекта" : "Commit: —"}</div>
                          </div>
                        </div>

                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
};
