import { expect, test } from 'bun:test';
import { stageChanges } from '../playground/src/draft-changes';

const base = { base: { commit: 'current' }, materials: { masters: [{ id: 'a' }, { id: 'b' }] } };
const changes = ['a', 'b'].map(id => ({ id, value: null }));

test('batch deletion preserves prior edits and does not mutate the loaded generation', async () => {
  const edit = { id: 'edit', category: 'masters', materialId: 'b', action: 'update', baseCommit: 'current',
    value: { id: 'b', title: 'B' }, revision: 1, media: [] };
  const state = { generation: 1, drafts: [edit] };
  const next = await stageChanges(base, state, 'masters', changes);
  expect(next.map(item => item.action)).toEqual(['delete', 'delete']);
  expect(next[1]).toMatchObject({ id: 'edit', revision: 2, previousValue: edit.value });
  expect(state.drafts).toEqual([edit]);
  expect(await stageChanges(base, { ...state, drafts: next }, 'masters', changes)).toBe(next);
});

test('a conflict on the last material rejects the whole batch', async () => {
  const conflict = { id: 'conflict', category: 'masters', materialId: 'b', baseCommit: 'old', base: { id: 'b', title: 'old' } };
  const state = { generation: 1, drafts: [conflict] };
  await expect(stageChanges(base, state, 'masters', changes)).rejects.toThrow('сверка');
  expect(state.drafts).toEqual([conflict]);
});
