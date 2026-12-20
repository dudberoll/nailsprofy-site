import { packDraftContent, sameContent } from './draft-content';
import type { Category, Draft, Media, State, Base } from './drafts';

type Change = { category: Category; id: string; value: any | null };
const marker = 'nailsprofi-local-data-migration-v1';
const keys = ['nailsprofi-demo-masters', 'nailsprofi-demo-blog', 'nailsprofi-demo-reviews'];
const localId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export class LegacyDataError extends Error {}

function readChanges(raw: (string | null)[]): Change[] {
  const [masters, articles, reviews] = raw.map(value => value === null ? null : JSON.parse(value));
  const result: Change[] = [];
  function add(category: Category, items: any[], deleted: string[] = []) {
    if (!Array.isArray(items) || !Array.isArray(deleted)) throw new LegacyDataError('Не удалось прочитать старые черновики браузера.');
    for (const value of items) {
      if (typeof value?.id !== 'string' || !value.id) throw new LegacyDataError('В старом черновике не указан идентификатор материала.');
      if (!deleted.includes(value.id)) result.push({ category, id: value.id, value: category === 'masters' && value.visible === false ? null : value });
    }
    for (const id of new Set(deleted)) {
      if (typeof id !== 'string' || !id) throw new LegacyDataError('В старом черновике не указан идентификатор материала.');
      result.push({ category, id, value: null });
    }
  }
  if (masters !== null) add('masters', masters);
  if (articles !== null) add('articles', articles.articles, articles.deleted);
  if (reviews !== null) add('reviews', reviews.items, reviews.deleted);
  return result;
}

export async function migrateDrafts(base: Base, state: State, upload: (file: Blob) => Promise<Media>, replace: (generation: number, drafts: Draft[]) => Promise<State>): Promise<State> {
  const raw = keys.map(key => localStorage.getItem(key));
  if (raw.every(value => value === null)) return state;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(raw)));
  const signature = Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, '0')).join('');
  if (localStorage.getItem(marker) === signature) return state;

  const drafts = [...state.drafts];
  const seen = new Set<string>();
  const now = new Date().toISOString();
  for (const { category, id, value } of readChanges(raw)) {
    const key = JSON.stringify([category, id]);
    const original = base.materials[category].find(item => item.id === id) || null;
    if (seen.has(key) || (!original && !localId.test(id)) || (category === 'articles' && original && value &&
      [ 'slug', 'url', 'wp_id' ].some(field => original[field] !== value[field]))) {
      throw new LegacyDataError('Некоторые старые правки нельзя однозначно связать с материалами сайта.');
    }
    seen.add(key);
    if (!original && value === null) continue;
    const saved = value === null ? { value, media: [] } : await packDraftContent(category, { ...original, ...value }, [], upload);
    if (sameContent(original, saved.value)) continue;

    const existing = drafts.find(item => item.category === category && item.materialId === id);
    if (existing) {
      if (sameContent(existing.value, saved.value) && sameContent(existing.base, original)) continue;
      throw new LegacyDataError('Для одного материала есть разные версии на диске и в браузере.');
    }
    drafts.push({
      id: crypto.randomUUID(), category, materialId: id, baseCommit: base.base.commit, base: original,
      value: saved.value, media: saved.media, action: !original ? 'create' : value === null ? 'delete' : 'update',
      revision: 1, createdAt: now, updatedAt: now,
    });
  }
  const result = drafts.length === state.drafts.length ? state : await replace(state.generation, drafts);
  localStorage.setItem(marker, signature);
  return result;
}
