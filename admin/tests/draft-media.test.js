import { test, expect } from 'bun:test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { createDraftMedia } from '../playground/draft-media.mjs';
import { createDraftStore } from '../playground/draft-store.mjs';
import { randomUUID } from 'node:crypto';

test('фотографии сохраняются вне сайта и проверяются при чтении', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nails-media-'));
  try {
    await mkdir(join(root, 'repo'));
    const drafts = await createDraftStore(join(root, 'local'), join(root, 'repo'));
    await drafts.initialize();
    const store = await createDraftMedia(join(root, 'local'), join(root, 'repo'));
    const bytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#fff' } }).png().toBuffer();
    const saved = await store.put(bytes);
    expect(await store.get(saved.hash)).toEqual(bytes);
    expect(await store.put(bytes)).toEqual(saved);
    const draft = { id: randomUUID(), category: 'masters', materialId: 'one', action: 'create', baseCommit: 'a'.repeat(40), base: null, value: { id: 'one' }, media: [saved], revision: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
    await drafts.replace(0, [draft]);
    expect((await drafts.read()).drafts[0].media).toEqual([saved]);
    await expect(store.put(Buffer.from([137,80,78,71,13,10,26,10]))).rejects.toThrow();
    await expect(store.get('../file')).rejects.toThrow();
    await writeFile(join(root, 'local', 'media', saved.hash), 'broken');
    await expect(store.get(saved.hash)).rejects.toThrow('повреждена');
    await expect(drafts.replace(1, [draft])).rejects.toThrow('повреждено');
  } finally { await rm(root, { recursive: true, force: true }); }
});
