import type { Base, Category, Draft, Media, State } from './drafts';
import { packDraftContent, sameContent } from './draft-content';

function baseValue(base: Base, category: Category, id: string) {
  return base.materials[category].find((item) => item.id === id) ?? null;
}

export function matchesBase(base: Base, draft: Draft) {
  return (
    draft.baseCommit === base.base.commit ||
    sameContent(draft.base, baseValue(base, draft.category, draft.materialId))
  );
}

type Change = { id: string; value: Draft['value']; attachments?: Media[] };

// Stage the entire selection before writing a single generation to disk.
export async function stageChanges(
  base: Base,
  state: State,
  category: Category,
  changes: Change[],
  uploadMedia: (file: Blob) => Promise<Media>,
) {
  let drafts = state.drafts;
  for (const { id, value, attachments = [] } of changes) {
    const old = drafts.find((item) => item.category === category && item.materialId === id);
    if (old && !matchesBase(base, old))
      throw new Error('Материал в локальной версии изменился. Черновик сохранён, но требуется сверка.');
    const original = baseValue(base, category, id);
    if (value !== null && value.id !== id) throw new Error('Неверный идентификатор материала.');
    const saved =
      value === null
        ? { value, media: [] }
        : await packDraftContent(category, value, [...(old?.media || []), ...attachments], uploadMedia);
    if (old && sameContent(old.value, saved.value) && sameContent(old.media, saved.media)) continue;
    let next: Draft | null = null;
    if (!sameContent(original, saved.value)) {
      const now = new Date().toISOString();
      next = {
        id: old?.id || crypto.randomUUID(),
        category,
        materialId: id,
        action: original === null ? 'create' : value === null ? 'delete' : 'update',
        baseCommit: base.base.commit,
        base: original,
        ...saved,
        revision: (old?.revision || 0) + 1,
        createdAt: old?.createdAt || now,
        updatedAt: now,
      };
      if (value === null && old?.action === 'update') {
        next.previousValue = old.value;
        next.previousMedia = old.media;
      }
    }
    if (!old && !next) continue;
    drafts = [...drafts.filter((item) => item.id !== old?.id), ...(next ? [next] : [])];
  }
  return drafts;
}
