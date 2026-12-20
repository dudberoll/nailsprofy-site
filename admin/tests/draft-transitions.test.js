import { test, expect } from 'bun:test';
import { saveDraft } from '../playground/draft-transitions.mjs';

test('повторное сохранение, возврат к основе и защита от устаревшей вкладки', () => {
  const base = { id: 'one', name: 'before' };
  const args = { current: null, expected: null, activeRelease: false, category: 'reviews', materialId: 'one', baseCommit: 'a'.repeat(40), base, value: { ...base, name: 'after' } };
  const first = saveDraft(args);
  expect(first.action).toBe('update');
  const second = saveDraft({ ...args, current: first, expected: { id: first.id, revision: first.revision }, value: { ...base, name: 'again' } });
  expect(second.revision).toBe(2);
  expect(() => saveDraft({ ...args, current: second, expected: { id: first.id, revision: 1 } })).toThrow('другой вкладке');
  expect(saveDraft({ ...args, current: second, expected: { id: second.id, revision: 2 }, value: base })).toBe(null);
  expect(saveDraft({ ...args, current: second, expected: { id: second.id, revision: 2 }, value: null }).previousValue).toEqual(second.value);
  expect(() => saveDraft({ ...args, activeRelease: true })).toThrow('выпуска');
  expect(() => saveDraft({ ...args, current: { ...first, pendingIntent: {} }, expected: { id: first.id, revision: 1 } })).toThrow('не поддерживается');
});
