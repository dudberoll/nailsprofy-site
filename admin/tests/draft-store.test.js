import { test, expect } from 'bun:test';
import { mkdtemp, mkdir, readFile, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createDraftStore } from '../playground/draft-store.mjs';

test('хранилище не теряет изменения при повторной записи и конфликте', async () => {
  const root = await mkdtemp(join(tmpdir(), 'draft-store-'));
  try {
    const repo = join(root, 'repo'); await mkdir(repo);
    const store = await createDraftStore(join(root, 'local'), repo);
    await store.initialize();
    const draft = { id: randomUUID(), category: 'reviews', materialId: '1', action: 'update', baseCommit: 'a'.repeat(40), base: { id: '1', text: 'old' }, value: { id: '1', text: 'new' }, media: [], revision: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
    await store.replace(0, [draft]);
    await expect(store.replace(0, [])).rejects.toThrow('другой вкладке');
    expect((await store.read()).drafts).toEqual([draft]);
    await expect(store.initialize()).rejects.toThrow('не пуста');
    await writeFile(join(store.path, 'drafts.json'), '{"schemaVersion":2,"drafts":[]}');
    await expect(store.replace(1, [])).rejects.toThrow('повреждено');
    expect(await readFile(join(store.path, 'drafts.json'), 'utf8')).toContain('schemaVersion');
    await unlink(join(store.path, 'drafts.json'));
    await expect(store.read()).rejects.toThrow('отсутствует');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('разрешена только игнорируемая папка local-data внутри Git', async () => {
  const root = await mkdtemp(join(tmpdir(), 'draft-store-repo-'));
  try {
    execFileSync('git', ['init', '-q', root]);
    await mkdir(join(root, 'local-data'), { mode: 0o700 });
    await expect(createDraftStore(join(root, 'local-data'), root)).rejects.toThrow('защиту local-data');
    await writeFile(join(root, '.gitignore'), '/local-data/drafts.json\n');
    await expect(createDraftStore(join(root, 'local-data'), root)).rejects.toThrow('защиту local-data');
    await writeFile(join(root, '.gitignore'), '/local-data/\n');
    const store = await createDraftStore(join(root, 'local-data'), root);
    await store.initialize();
    expect((await store.read()).drafts).toEqual([]);
    await writeFile(join(root, '.gitignore'), '');
    await expect(store.replace(0, [])).rejects.toThrow('защиту local-data');
    expect((await store.read()).generation).toBe(0);
    await writeFile(join(root, '.gitignore'), '/local-data/\n');
    await expect(createDraftStore(join(root, 'other'), root)).rejects.toThrow('вне репозитория');
    execFileSync('git', ['-C', root, 'add', '-f', 'local-data/drafts.json']);
    await expect(createDraftStore(join(root, 'local-data'), root)).rejects.toThrow('защиту local-data');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('конкурирующие записи и небезопасные данные не перезаписывают хранилище', async () => {
  const root = await mkdtemp(join(tmpdir(), 'draft-store-'));
  try {
    const repo = join(root, 'repo'); await mkdir(repo);
    const store = await createDraftStore(join(root, 'local'), repo); await store.initialize();
    const results = await Promise.allSettled([store.replace(0, []), store.replace(0, [])]);
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect((await store.read()).generation).toBe(1);
    await expect(store.replace(1, [{ unexpected: true }])).rejects.toThrow();
    expect((await store.read()).generation).toBe(1);
    await expect(createDraftStore(join(repo, 'forbidden'), repo)).rejects.toThrow('вне репозитория');
    const outside = join(root, 'outside'); await writeFile(outside, '{}');
    await unlink(join(store.path, 'drafts.json'));
    await symlink(outside, join(store.path, 'drafts.json'));
    await expect(store.read()).rejects.toThrow();
  } finally { await rm(root, { recursive: true, force: true }); }
});
