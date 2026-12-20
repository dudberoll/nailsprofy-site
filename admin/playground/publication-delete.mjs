import { isDeepStrictEqual } from 'node:util';
import { readPublishedMaterials } from './published-base.mjs';

export function checkDeletionTargets(state, rows) {
  for (const row of rows) {
    const matches = item => item.category === row.category && item.materialId === row.materialId;
    const active = state.history?.find(matches);
    if (!active || active.action === 'delete' || active.id !== row.id) {
      throw Error('Эта публикация уже не актуальна. Обновите таблицу.');
    }
    if (state.drafts.some(matches)) {
      throw Error('У материала есть черновик. Сначала опубликуйте или отмените его.');
    }
  }
}

// Resolve server-owned history IDs, never a path or a record supplied by the browser.
export async function deletionTargets(root, site, state, input, read = readPublishedMaterials) {
  const ids = input.publications;
  if (input.confirm !== 'delete-from-site' || input.selected !== undefined ||
      !Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
      input.baseCommit !== site.base.commit) {
    throw Error('Нужно подтвердить удаление для текущей версии сайта. Обновите таблицу.');
  }
  const rows = ids.map(id => state.history?.find(row => row.id === id));
  if (rows.some(row => !row)) throw Error('Публикация не найдена.');
  checkDeletionTargets(state, rows);
  const versions = new Map([[site.base.commit, site.materials]]);
  const deletions = [];
  for (const row of rows) {
    const { category, materialId, commit, id, title } = row;
    if (!versions.has(commit)) versions.set(commit, await read(root, commit));
    const find = materials => materials[category].find(item => item.id === materialId);
    const base = find(site.materials);
    if (!base || !isDeepStrictEqual(base, find(versions.get(commit)))) {
      throw Error('Материал изменился после публикации или уже удалён. Сверьте его в каталоге.');
    }
    deletions.push({ id, revision: 1, title, action: 'delete', category, materialId, base, value: null, media: [] });
  }
  return deletions;
}
