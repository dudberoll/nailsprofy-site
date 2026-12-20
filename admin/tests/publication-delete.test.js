import { test, expect } from 'bun:test';
import { deletionTargets, checkDeletionTargets } from '../playground/publication-delete.mjs';

const commit = 'a'.repeat(40);
const row = { category: 'articles', action: 'create', id: 'release-1', commit, materialId: 'post', title: 'Статья' };
const article = { id: 'post', slug: 'post', title: row.title };
const site = { base: { commit }, materials: { articles: [article] } };
const input = { confirm: 'delete-from-site', publications: [row.id], baseCommit: commit };
const state = { history: [row], drafts: [{ id: 'draft', category: 'reviews', materialId: 'post' }] };

test('удаление Active использует данные сайта и перепроверяет выбор перед push', async () => {
  const targets = await deletionTargets('', site, state, input);
  expect(targets[0]).toMatchObject({ base: article, action: 'delete', value: null });
  expect(() => checkDeletionTargets(state, targets)).not.toThrow();
  expect(() => checkDeletionTargets({ ...state, drafts: [row] }, targets)).toThrow('черновик');
  expect(() => checkDeletionTargets({ ...state, history: [{ ...row, action: 'delete' }] }, targets)).toThrow('не актуальна');
  expect(state.drafts).toHaveLength(1);
});

test('нельзя удалить пример, смешать операции или удалить устаревшую версию', async () => {
  for (const extra of [{ publications: ['usr_01'] }, { selected: [] }, { publications: [row.id, row.id] },
    { baseCommit: 'other' }, { confirm: 'commit-push-main-publish-vps' }]) {
    await expect(deletionTargets('', site, state, { ...input, ...extra })).rejects.toThrow();
  }
  const newer = { ...row, id: 'release-2', action: 'update' };
  await expect(deletionTargets('', site, { ...state, history: [newer, row] }, input)).rejects.toThrow('не актуальна');
  const previous = { ...state, history: [{ ...row, commit: 'b'.repeat(40) }] };
  await expect(deletionTargets('', site, previous, input, async () => ({ articles: [{ ...article, title: 'Иное' }] }))).rejects.toThrow('изменился');
  expect(await deletionTargets('', site, previous, input, async () => site.materials)).toHaveLength(1);
});
