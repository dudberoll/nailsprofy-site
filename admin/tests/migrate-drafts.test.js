import { test, expect } from 'bun:test';
import { LegacyDataError, migrateDrafts } from '../playground/src/migrate-drafts.ts';

const review = { id: 'existing', name: 'Автор', text: 'Текст', rating: '5' };
const base = { base: { commit: 'a'.repeat(40) }, materials: { masters: [], articles: [], reviews: [review] } };
const state = { generation: 0, drafts: [] };
const noUpload = () => { throw Error('upload'); };

test('сохраняет правки браузера один раз и сохраняет старые данные', async () => {
  const previous = globalThis.localStorage;
  const key = 'nailsprofi-demo-reviews';
  const legacy = JSON.stringify({ items: [{ ...review, text: 'Правка' }], deleted: [] });
  const data = new Map([[key, legacy]]);
  globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  try {
    const next = await migrateDrafts(base, state, noUpload, async (generation, drafts) => ({ generation: generation + 1, drafts }));
    expect(next.drafts).toHaveLength(1);
    expect(next.drafts[0]).toMatchObject({ category: 'reviews', action: 'update', materialId: review.id, value: { text: 'Правка' }, revision: 1 });
    expect(data.get(key)).toBe(legacy);
    expect(await migrateDrafts(base, state, noUpload, () => { throw Error('replace'); })).toBe(state);
  } finally { globalThis.localStorage = previous; }
});

test('не импортирует неизвестные материалы и не переопределяет файловые правки', async () => {
  const previous = globalThis.localStorage;
  const key = 'nailsprofi-demo-reviews';
  const data = new Map();
  globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  try {
    data.set(key, '{"items":[{"id":"unknown"}],"deleted":[]}');
    await expect(migrateDrafts(base, state, noUpload, () => { throw Error('replace'); })).rejects.toBeInstanceOf(LegacyDataError);
    data.set(key, JSON.stringify({ items: [{ ...review, text: 'Браузер' }], deleted: [] }));
    const disk = { generation: 1, drafts: [{ category: 'reviews', materialId: review.id, value: { ...review, text: 'Диск' } }] };
    await expect(migrateDrafts(base, disk, noUpload, () => { throw Error('replace'); })).rejects.toBeInstanceOf(LegacyDataError);
    expect(data.size).toBe(1);
  } finally { globalThis.localStorage = previous; }
});
