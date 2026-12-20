import { test, expect } from 'bun:test';
import { mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash, randomUUID } from 'node:crypto';
import { prepareRelease, runPreparationAgent, validatePreviewEdits } from '../playground/prepare-release.mjs';
import { servePreview } from '../playground/local-preview.mjs';
import { planPortfolioPreview, planPreview } from '../playground/preview-content.mjs';

test('локальный снимок и результат Codex ограничены выбранной версией и её кадрами', async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'prepare-test-')));
  try {
    const bytes = Buffer.from('test image');
    const hash = createHash('sha256').update(bytes).digest('hex');
    const photo = { hash, size: bytes.length, type: 'image/png' };
    const id = randomUUID();
    const commit = 'a'.repeat(40);
    const value = { id: 'target', title: 'Пример', slug: 'target', wp_id: -1, url: '/blog/target/',
      date: '2026-01-01 00:00:00', body: ['Текст', `![Фото](/__nailsprofi/drafts/photo/${hash}.png)`] };
    const draft = { id, revision: 1, category: 'articles', action: 'create', materialId: value.id,
      baseCommit: commit, base: null, value, media: [photo] };
    const existing = [{ id: 'keep', title: 'Сохраняем', wp_id: 1 }];
    const store = { path: root, read: async () => ({ drafts: [draft, { ...draft, id: randomUUID() }] }) };
    const options = { root, store, media: { get: async () => bytes }, selected: [{ id, revision: 1 }] };
    const calls = [];
    const run = async (command, args) => {
      calls.push([command, args]);
      return { stdout: args[0] === 'rev-parse' ? commit : JSON.stringify(existing) };
    };
    const operation = await prepareRelease({ ...options, run });
    const manifest = JSON.parse(await readFile(join(operation.snapshot, 'manifest.json'), 'utf8'));
    expect(manifest.changes[0].id).toBe(id);
    expect(manifest.changes[0].revision).toBe(1);
    expect(manifest.changes[0].images).toHaveLength(1);
    expect(await readFile(join(operation.snapshot, 'media', hash))).toEqual(bytes);
    expect(calls.map(([cmd, args]) => [cmd, args[0]])).toEqual([['git', 'rev-parse'], ['git', 'show']]);

    const data = join(operation.work, manifest.changes[0].dataFile);
    const asset = join(operation.work, 'website/public', manifest.changes[0].images[0].path);
    await mkdir(dirname(asset), { recursive: true });
    await writeFile(asset, bytes);
    await writeFile(data, JSON.stringify([existing[0], manifest.changes[0].record]));
    expect((await validatePreviewEdits(operation.work, operation.plan)).size).toBe(2);

    await writeFile(data, JSON.stringify([{ ...existing[0], title: 'Посторонняя правка' }, manifest.changes[0].record]));
    await expect(validatePreviewEdits(operation.work, operation.plan)).rejects.toThrow('другие материалы');
    await writeFile(data, JSON.stringify([existing[0], manifest.changes[0].record]));
    await writeFile(asset, Buffer.alloc(bytes.length));
    await expect(validatePreviewEdits(operation.work, operation.plan)).rejects.toThrow('отличается');
    await rm(asset);
    await symlink(join(operation.snapshot, 'media', hash), asset);
    await expect(validatePreviewEdits(operation.work, operation.plan)).rejects.toThrow('ожидаемые файлы');

    await expect(prepareRelease({ ...options, selected: [{ id, revision: 2 }], run })).rejects.toThrow('изменился');
    await expect(prepareRelease({ ...options, selected: [...options.selected, ...options.selected], run })).rejects.toThrow('повторений');
    const agent = async (_command, args) => {
      expect(args).toContain('sandbox_workspace_write.network_access=false');
      expect(args).toContain('approval_policy="never"');
      throw Error('agent failed');
    };
    await expect(runPreparationAgent(operation, { run: agent })).rejects.toThrow('agent failed');
    const status = JSON.parse(await readFile(join(operation.directory, 'status.json'), 'utf8'));
    expect(status.status).toBe('failed');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('предпросмотр правки существующей статьи сохраняет её исторический URL', () => {
  const hash = 'a'.repeat(64);
  const original = {
    id: 'existing', slug: 'existing', wp_id: 320, url: 'https://nailsprofi.ru/stati/existing.html',
    date: '2013-01-01 10:00:00', title: 'Статья', body: ['Текст'],
  };
  const value = { ...original, body: [...original.body, `![Фото](/__nailsprofi/drafts/photo/${hash}.webp)`] };
  const plan = planPreview({
    category: 'articles', action: 'update', materialId: original.id, base: original, value,
    media: [{ hash, size: 1, type: 'image/webp' }],
  }, [original]);
  expect(plan.route).toBe('/blog/existing/');
  expect(plan.record.url).toBe(original.url);
  expect(plan.expected).toHaveLength(1);
});

test('пакет объединяет несколько правок одного файла и отклоняет неполный результат', async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'prepare-batch-')));
  try {
    const commit = 'a'.repeat(40);
    const reviews = [{ id: 'one', name: 'Один', text: 'Текст', rating: '5' }];
    const drafts = [
      { id: randomUUID(), revision: 1, category: 'reviews', action: 'update', materialId: 'one', base: reviews[0], value: { ...reviews[0], text: 'Новый текст' }, media: [] },
      { id: randomUUID(), revision: 1, category: 'reviews', action: 'create', materialId: 'two', base: null, value: { id: 'two', name: 'Два', text: 'Отзыв', rating: '4' }, media: [] },
    ];
    const run = async (_command, args) => ({ stdout: args[0] === 'rev-parse' ? commit : JSON.stringify(reviews) });
    const selected = drafts.map(({ id, revision }) => ({ id, revision }));
    const options = { root, store: { path: root, read: async () => ({ drafts }) }, media: {}, selected, run };
    const operation = await prepareRelease(options);
    const manifest = JSON.parse(await readFile(join(operation.snapshot, 'manifest.json'), 'utf8'));
    expect(manifest.changes.map(change => change.id)).toEqual(drafts.map(draft => draft.id));
    const file = join(operation.work, 'website/src/data/reviews.json');
    await writeFile(file, JSON.stringify([drafts[0].value]));
    await expect(validatePreviewEdits(operation.work, operation.plan)).rejects.toThrow('выбранных черновиков');
    await writeFile(file, JSON.stringify(drafts.map(draft => draft.value)));
    expect((await validatePreviewEdits(operation.work, operation.plan)).size).toBe(1);
    await expect(prepareRelease({ ...options, selected: [selected[0], { ...selected[1], revision: 2 }] })).rejects.toThrow('изменился');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('портфолио готовит добавление, замену и удаление с проверкой исходного файла', async () => {
  const hash = 'a'.repeat(64);
  const photo = { hash, size: 10, type: 'image/webp' };
  const current = [{ id: '423_M_height.webp', title: 'Работа №423', sourceHash: 'b'.repeat(40), photo: '/images/portfolio/423_M_height.webp' }];
  const value = { id: 'new', title: 'Работа', photo: `/__nailsprofi/drafts/photo/${hash}.webp` };
  const create = planPortfolioPreview({ action: 'create', materialId: 'new', base: null, value, media: [photo] }, current);
  expect(create.images[0].path).toBe(`/images/portfolio/424_draft-${hash}.webp`);
  expect(create.remove).toBeNull();
  const update = planPortfolioPreview({ action: 'update', materialId: current[0].id, base: current[0], value: { ...current[0], photo: value.photo }, media: [photo] }, current);
  expect(update.images[0].path).toBe(`/images/portfolio/423_draft-${hash}.webp`);
  expect(update.remove).toBe('website/public/images/portfolio/423_M_height.webp');
  const deleted = planPortfolioPreview({ action: 'delete', materialId: current[0].id, base: current[0], value: null, media: [] }, current);
  expect(deleted.images).toEqual([]);
  expect(deleted.remove).toBe(update.remove);
  expect(() => planPortfolioPreview({ action: 'delete', materialId: current[0].id, base: { ...current[0], sourceHash: 'c'.repeat(40) }, value: null, media: [] }, current)).toThrow('изменилась');
  const root = await realpath(await mkdtemp(join(tmpdir(), 'portfolio-preview-')));
  try {
    const old = join(root, deleted.remove);
    await mkdir(dirname(old), { recursive: true });
    await writeFile(old, 'old');
    const plan = { removes: [deleted.remove], expected: {}, images: [] };
    await expect(validatePreviewEdits(root, plan)).rejects.toThrow('не удалил');
    await rm(old);
    expect((await validatePreviewEdits(root, plan)).size).toBe(0);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('сервер предпросмотра отдаёт только статические файлы сборки', async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'serve-preview-')));
  const dist = join(root, 'dist');
  await mkdir(dist);
  await writeFile(join(dist, 'index.html'), '<h1>Preview</h1>');
  await writeFile(join(root, 'manifest.json'), 'private');
  await symlink(join(root, 'manifest.json'), join(dist, 'manifest.json'));
  const { origin, server } = await servePreview(dist);
  try {
    const page = await fetch(origin);
    expect(await page.text()).toContain('Preview');
    expect(page.headers.get('content-security-policy')).toContain("connect-src 'self'");
    expect((await fetch(origin + '/manifest.json')).status).toBe(404);
    expect((await fetch(origin + '/%2e%2e%2fmanifest.json')).status).toBe(404);
    expect((await fetch(origin, { method: 'POST' })).status).toBe(403);
  } finally { await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); await rm(root, { recursive: true, force: true }); }
});
