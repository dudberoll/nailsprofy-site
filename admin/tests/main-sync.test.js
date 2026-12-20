import { test, expect } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mainSync } from '../playground/main-sync.mjs';

test('обновление main сохраняет ветку, черновики и последнюю рабочую версию при ошибке', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'admin-sync-'));
  const root = join(dir, 'editor');
  const remote = join(dir, 'source');
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { cwd, encoding: 'utf8' }).trim();
  try {
    git(dir, 'init', '-q', '-b', 'main', remote);
    const data = join(remote, 'website/src/data');
    const photos = join(remote, 'website/public/images/masters');
    await mkdir(data, { recursive: true });
    await mkdir(photos, { recursive: true });
    for (const name of ['masters', 'reviews', 'blogArticles']) await writeFile(join(data, name + '.json'), '[]');
    await writeFile(join(photos, 'one.webp'), 'old');
    git(remote, 'add', '.');
    git(remote, 'commit', '-qm', 'initial');
    git(dir, 'clone', '-q', remote, root);
    git(root, 'switch', '-qc', 'editor');
    await mkdir(join(root, 'local-data'));
    const drafts = join(root, 'local-data/drafts.json');
    await writeFile(drafts, 'untouched');
    const site = mainSync(root);
    const before = await site.local();
    expect((await site.check()).commit).toBe(before.base.commit);
    await writeFile(join(photos, 'one.webp'), 'new');
    await writeFile(join(data, 'masters.json'), '[{"id":"one"}]');
    git(remote, 'commit', '-qam', 'update');
    const next = await site.sync();
    expect(next.materials.masters[0].id).toBe('one');
    expect((await site.image('/images/masters/one.webp')).toString()).toBe('new');
    expect(next.base.commit).toBe((await site.check()).commit);
    await writeFile(join(data, 'masters.json'), 'invalid');
    git(remote, 'commit', '-qam', 'broken');
    await expect(site.sync()).rejects.toThrow();
    expect((await mainSync(root).local()).base.commit).toBe(next.base.commit);
    expect(git(root, 'branch', '--show-current')).toBe('editor');
    expect(git(root, 'rev-parse', 'HEAD')).toBe(before.base.commit);
    expect(await readFile(drafts, 'utf8')).toBe('untouched');
  } finally { await rm(dir, { recursive: true, force: true }); }
}, 15000);
