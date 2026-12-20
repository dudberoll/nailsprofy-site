import { test, expect } from 'bun:test';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publish, publisher } from '../playground/publish.mjs';

const base = 'a'.repeat(40);
const commit = 'b'.repeat(40);

test('нельзя запустить отправку без явного подтверждения', async () => {
  await expect(publisher('', {}).start({}, {}, {})).rejects.toThrow('Подтвердите');
});

async function simulate(scenario) {
  const directory = await mkdtemp(join(tmpdir(), 'admin-publish-'));
  const selected = [{ id: 'one', revision: 1 }, { id: 'two', revision: 2 }];
  const operation = { directory, root: directory, baseCommit: base, selected, plan: { plans: [], removes: [] } };
  const events = [];
  let pushed = false, remaining;
  const store = {
    read: async () => ({ generation: 1, drafts: [...selected.map(d => pushed && d.id === 'one' ? { ...d, revision: 2 } : d), { id: 'other' }] }),
    replace: async (_, drafts) => { remaining = drafts; },
  };
  try {
    await mkdir(join(directory, 'site'));
    await writeFile(join(directory, 'site/data.json'), '[]');
    await publish(operation, {
      store, site: { sync: async () => ({ base: { commit } }) },
      report: async event => events.push(event),
      prepare: async () => ({ status: 'ready', files: ['data.json'] }),
      inspect: async () => ({
        matchesMain: scenario !== 'diverged',
        commit: pushed && scenario !== 'wrong-version' ? commit : base,
      }),
      run: async (cmd, args) => {
        if (cmd === 'git' && args[0] === 'push') pushed = true;
        if (cmd === 'bash' && scenario === 'network') throw Error('offline');
        return { stdout: args[0] === 'rev-parse' ? commit : '' };
      },
    });
    return { result: events.at(-1), pushed, remaining };
  } finally { await rm(directory, { recursive: true, force: true }); }
}

test('успех только после переключения, последующие ревизии и остальные черновики остаются', async () => {
  const { result, remaining } = await simulate('success');
  expect(result.status).toBe('published');
  expect(remaining).toEqual([{ id: 'one', revision: 2 }, { id: 'other' }]);
});

test('расхождение до отправки, обрыв и неверная версия VPS не удаляют черновики', async () => {
  for (const reason of ['diverged', 'network', 'wrong-version']) {
    const { result, pushed, remaining } = await simulate(reason);
    expect(result.status).toBe('failed');
    expect(pushed).toBe(reason !== 'diverged');
    expect(remaining).toBeUndefined();
  }
});
