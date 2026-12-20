import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

// A caller must supply material from a verified published base, never the editor checkout.
export function saveDraft({ current, expected, category, materialId, baseCommit, base, value, media = [], activeRelease, now = new Date().toISOString() }) {
  if (activeRelease !== false) throw Error('Нельзя изменить черновик до проверки активного выпуска.');
  if (!['masters', 'articles', 'reviews', 'portfolio'].includes(category) || typeof materialId !== 'string' || !materialId || !/^[0-9a-f]{40}$/.test(baseCommit)) throw Error('Некорректный материал или основа.');
  if (current ? !expected || expected.id !== current.id || expected.revision !== current.revision : expected !== null) throw Error('Черновик изменился в другой вкладке.');
  if (current && (current.category !== category || current.materialId !== materialId || current.baseCommit !== baseCommit || !isDeepStrictEqual(current.base, base))) throw Error('Основа черновика изменилась.');
  if (!Array.isArray(media) || (current && current.pendingIntent !== undefined)) throw Error('Состояние черновика пока не поддерживается.');
  if (value !== null && (typeof value !== 'object' || Array.isArray(value) || value.id !== materialId)) throw Error('Идентификатор материала не совпадает.');
  if (base !== null && (typeof base !== 'object' || Array.isArray(base) || base.id !== materialId)) throw Error('Идентификатор основы не совпадает.');
  if (base === null && value === null) return null;
  if (base !== null && value !== null && isDeepStrictEqual(base, value) && !media.length) return null;
  if (current && isDeepStrictEqual(current.value, value) && isDeepStrictEqual(current.media, media)) return current;
  const prior = value === null && current?.action === 'update' ? { previousValue: current.value, previousMedia: current.media } : {};
  return { id: current?.id ?? randomUUID(), category, materialId, baseCommit, base, value, action: base === null ? 'create' : value === null ? 'delete' : 'update', media: value === null ? [] : media, revision: (current?.revision ?? 0) + 1, createdAt: current?.createdAt ?? now, updatedAt: now, ...prior };
}
