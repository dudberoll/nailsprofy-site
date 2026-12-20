import { useCallback, useEffect, useRef, useState } from 'react';
import { migrateDrafts } from './migrate-drafts';
import { matchesBase, stageChanges } from './draft-changes';

export type Category = 'masters' | 'articles' | 'reviews' | 'portfolio';
export type Media = { hash: string; size: number; type: string };
export type Draft = { id: string; category: Category; materialId: string; action: 'create' | 'update' | 'delete'; baseCommit: string; base: any; value: any; media: Media[]; revision: number; createdAt: string; updatedAt: string; previousValue?: any; previousMedia?: Media[] };
export type Release = { id: string; threadId?: string; status: 'running' | 'published' | 'failed'; message: string; commit?: string; time: number };
export async function publishDrafts(drafts: Draft[]) {
  await post('/publish', {
    confirm: 'commit-push-main-publish-vps',
    selected: drafts.map(({ id, revision }) => ({ id, revision })),
  });
  window.dispatchEvent(new Event('nailsprofi-publish'));
}
export type Publication = {
  id: string; category: Category; materialId: string; action: Draft['action'];
  title: string; label: string; commit: string; time: string; fields: string[][]; actions: string[];
};
export async function deletePublications(rows: Publication[], baseCommit: string) {
  await post('/publish', {
    confirm: 'delete-from-site',
    baseCommit,
    publications: rows.map(row => row.id),
  });
  window.dispatchEvent(new Event('nailsprofi-publish'));
}
export type State = { generation: number; drafts: Draft[]; history?: Publication[] };
export type Base = { base: { commit: string; reviewsUpdatedOn?: string }; materials: Record<Category, any[]> };

async function post(path: string, value: unknown) {
  const res = await fetch('/__nailsprofi/drafts' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-nailsprofi-request': '1' }, body: JSON.stringify(value) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Не удалось сохранить данные.');
  return data;
}

async function replace(generation: number, drafts: Draft[]): Promise<State> {
  return (await post('/replace', { generation, drafts })).state;
}

async function uploadMedia(file: Blob): Promise<Media> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
  return post('/media/save', { base64: btoa(binary) });
}

export function useDrafts() {
  const [release, setRelease] = useState<Release | null>(null);
  const [base, setBase] = useState<Base | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');
  const [initialCommit, setInitialCommit] = useState('');
  const [syncStatus, setSyncStatus] = useState('');
  const [legacyWarning, setLegacyWarning] = useState('');
  const current = useRef<State | null>(null);
  const pending = useRef(false);

  const apply = useCallback((next: State) => {
    current.current = next;
    setState(next);
  }, []);

  const load = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    try {
      const [localBase, local] = await Promise.all([post('/base', {}), post('/read', {})]);
      try {
        local.state = await migrateDrafts(localBase, local.state, uploadMedia, replace);
        setLegacyWarning('');
      } catch (e) {
        setLegacyWarning(`Старые правки сохранены в браузере. Перенос не завершён. ${e instanceof Error ? e.message : ''}`);
        local.state = (await post('/read', {})).state;
      }
      apply(local.state);
      setBase(localBase);
      setInitialCommit(localBase.base.commit);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось загрузить данные.'); }
    finally { pending.current = false; }
  }, [apply]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!initialCommit) return;
    let stopped = false;
    let timer: number;
    async function sync() {
      try {
        const remote = await post('/check-main', {});
        if (stopped || remote.commit === initialCommit) return;
        setSyncStatus('syncing');
        const [next] = await Promise.all([post('/sync-main', {}), new Promise(resolve => setTimeout(resolve, 1100))]);
        if (stopped) return;
        // Never replace a form's original material while the user is editing it.
        if (pending.current || document.querySelector('dialog[open]')) setSyncStatus('waiting');
        while (!stopped && (pending.current || document.querySelector('dialog[open]'))) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        if (stopped) return;
        setBase(next);
        setSyncStatus('updated');
        timer = window.setTimeout(() => setSyncStatus(''), 2200);
      } catch {
        if (!stopped) {
          setSyncStatus('offline');
          timer = window.setTimeout(() => setSyncStatus(''), 6000);
        }
      }
    }
    void sync();
    return () => { stopped = true; clearTimeout(timer); };
  }, [initialCommit]);

  useEffect(() => {
    let stopped = false;
    let timer: number;
    let running = false;
    async function refresh() {
      clearTimeout(timer);
      try {
        const result: Release | null = await post('/publish/status', {});
        if (stopped) return;
        setRelease(result);
        if (result?.status === 'running') {
          running = true;
          timer = window.setTimeout(refresh, 1500);
        } else if (running && result?.status === 'published') {
          if (pending.current || document.querySelector('dialog[open]')) {
            timer = window.setTimeout(refresh, 1000);
          } else {
            running = false;
            await load();
          }
        }
      } catch {
        if (!stopped) timer = window.setTimeout(refresh, 5000);
      }
    }
    function started() { running = true; void refresh(); }
    window.addEventListener('nailsprofi-publish', started);
    void refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener('nailsprofi-publish', started);
    };
  }, [load]);

  const commitChanges = useCallback(async (category: Category, changes: Parameters<typeof stageChanges>[3]) => {
    if (!base || !current.current || pending.current) throw new Error('Дождитесь загрузки или окончания сохранения.');
    pending.current = true;
    try {
      const state = current.current;
      const drafts = await stageChanges(base, state, category, changes, uploadMedia);
      if (drafts !== state.drafts) apply(await replace(state.generation, drafts));
    } finally { pending.current = false; }
  }, [base, apply]);

  const update = useCallback((category: Category, id: string, value: Draft['value'], attachments: Media[] = []) =>
    commitChanges(category, [{ id, value, attachments }]), [commitChanges]);

  const remove = useCallback((category: Category, ids: string[]) =>
    commitChanges(category, ids.map(id => ({ id, value: null }))), [commitChanges]);

  const cancel = useCallback(async (selected: Draft[]) => {
    if (!current.current || pending.current) throw new Error('Дождитесь окончания сохранения.');
    const state = current.current;
    for (const item of selected) if (!state.drafts.some(draft => draft.id === item.id && draft.revision === item.revision)) throw new Error('Черновик изменился. Обновите список.');
    pending.current = true;
    try { apply(await replace(state.generation, state.drafts.filter(item => !selected.some(selected => selected.id === item.id)))); }
    finally { pending.current = false; }
  }, [apply]);

  const readPhoto = useCallback(async (hash: string, type?: string) => {
    const stored = current.current?.drafts.flatMap(draft => draft.media).find(item => item.hash === hash);
    const result = await post('/media/read', { hash });
    return (await fetch(`data:${type || stored?.type || 'image/jpeg'};base64,${result.base64}`)).blob();
  }, []);

  const values = useCallback((category: Category) => {
    if (!base || !state) return [];
    const entries = state.drafts.filter(draft => draft.category === category && matchesBase(base, draft));
    const newEntries = entries.filter(draft => draft.base === null);
    if (category === 'portfolio') newEntries.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    const added = newEntries.map(draft => draft.value);
    const existing = base.materials[category].map(item => { const draft = entries.find(d => d.materialId === item.id); return draft ? draft.value : item; });
    return (category === 'portfolio' ? [...added, ...existing] : [...existing, ...added]).filter(Boolean);
  }, [base, state]);
  const hasConflicts = Boolean(base && state?.drafts.some(draft => !matchesBase(base, draft)));
  return { base, release, state, syncStatus, error, legacyWarning, hasConflicts, load, update, remove, cancel, upload: uploadMedia, readPhoto, values };
}
