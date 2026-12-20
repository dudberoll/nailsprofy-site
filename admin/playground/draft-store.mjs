import { maxPhotoBytes, photoTypes } from './photo-policy.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { mkdir, open, realpath, rename, rmdir, stat, unlink } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';

// Not connected to the editor: category validation and release states are not implemented yet.
const categories = new Set(['masters', 'articles', 'reviews', 'portfolio']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const commit = /^[0-9a-f]{40}$/;
const plainObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const snapshot = x => x === null || plainObject(x);
const maxBytes = 20 * 1024 * 1024;
const exactKeys = (object, keys) => Object.keys(object).every(key => keys.includes(key)) && keys.every(key => Object.hasOwn(object, key));
const draftKeys = ['id', 'category', 'materialId', 'action', 'baseCommit', 'base', 'value', 'media', 'revision', 'createdAt', 'updatedAt'];
const validMedia = media => Array.isArray(media) && media.every(item => plainObject(item) && exactKeys(item, ['hash', 'size', 'type']) && /^[a-f0-9]{64}$/.test(item.hash) && Number.isSafeInteger(item.size) && item.size > 0 && item.size <= maxPhotoBytes && photoTypes.includes(item.type));

function validateState(state) {
  if (!plainObject(state) || !exactKeys(state, ['schemaVersion', 'generation', 'drafts', ...(Object.hasOwn(state, 'history') ? ['history'] : [])]) || state.schemaVersion !== 1 || !Number.isSafeInteger(state.generation) || state.generation < 0 || !Array.isArray(state.drafts)) throw new Error('Хранилище повреждено или имеет неподдерживаемую версию.');
  if (Object.hasOwn(state, 'history') && (!Array.isArray(state.history) || !state.history.every(row =>
    plainObject(row) && commit.test(row.commit) && categories.has(row.category) &&
    ['create', 'update', 'delete'].includes(row.action) && Number.isFinite(Date.parse(row.time)) &&
    ['id', 'materialId', 'label', 'title'].every(key => typeof row[key] === 'string') &&
    Array.isArray(row.actions) && row.actions.every(action => typeof action === 'string') &&
    Array.isArray(row.fields) && row.fields.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(value => typeof value === 'string'))
  ))) throw Error('Повреждена история публикаций.');
  const keys = new Set(); const ids = new Set();
  for (const draft of state.drafts) {
    if (!plainObject(draft) || !draftKeys.every(key => Object.hasOwn(draft, key)) || Object.keys(draft).some(key => ![...draftKeys, 'previousValue', 'previousMedia'].includes(key)) || !uuid.test(draft.id) || !categories.has(draft.category) || typeof draft.materialId !== 'string' || !draft.materialId || draft.materialId.length > 200 || !['create', 'update', 'delete'].includes(draft.action) || !commit.test(draft.baseCommit) || !snapshot(draft.base) || !snapshot(draft.value) || !Number.isSafeInteger(draft.revision) || draft.revision < 1 || typeof draft.createdAt !== 'string' || typeof draft.updatedAt !== 'string' || !validMedia(draft.media) || (draft.previousValue !== undefined && (draft.action !== 'delete' || !plainObject(draft.previousValue) || !validMedia(draft.previousMedia))) || (draft.previousValue === undefined && draft.previousMedia !== undefined) || (draft.action === 'create' ? draft.base !== null || draft.value === null : draft.base === null || (draft.action === 'delete' ? draft.value !== null : draft.value === null))) throw new Error('Хранилище содержит повреждённый или неподдерживаемый черновик.');
    const key = JSON.stringify([draft.category, draft.materialId]);
    if (keys.has(key) || ids.has(draft.id)) throw new Error('В хранилище обнаружены повторяющиеся черновики.');
    keys.add(key); ids.add(draft.id);
  }
  return state;
}

async function syncDirectory(path) {
  const dir = await open(path, 'r');
  try { await dir.sync(); } finally { await dir.close(); }
}

async function atomicWrite(path, contents) {
  const dir = dirname(path); const temp = join(dir, `.write-${randomUUID()}`);
  let file; let moved = false;
  try {
    file = await open(temp, 'wx', 0o600);
    await file.writeFile(contents); await file.sync(); await file.close(); file = null;
    await rename(temp, path); moved = true;
    await syncDirectory(dir);
  } catch (error) {
    if (moved) throw new Error('Результат сохранения не определён. Перечитайте хранилище перед повтором.', { cause: error });
    throw error;
  } finally {
    if (file) await file.close();
    if (!moved) await unlink(temp).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
}

// Refuse automatic stale-lock recovery: another process may still be writing.
async function locked(directory, fn) {
  const lock = join(directory, 'write.lock');
  try { await mkdir(lock, { mode: 0o700 }); }
  catch (error) { if (error.code === 'EEXIST') throw new Error('Хранилище занято или предыдущая запись прервалась. Проверьте блокировку перед восстановлением.'); throw error; }
  try { return await fn(); } finally { try { await rmdir(lock); } catch (error) { throw new Error('Не удалось снять блокировку; результат записи может быть неизвестен. Перечитайте хранилище.', { cause: error }); } }
}

function rejectGitRepository(path) {
  const env = { ...process.env, LC_ALL: 'C' };
  for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key];
  try { execFileSync('git', ['-C', path, 'rev-parse', '--show-toplevel'], { env, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (error) {
    if (error.status === 128 && String(error.stderr).startsWith('fatal: not a git repository')) return;
    throw new Error('Не удалось проверить расположение хранилища относительно Git.', { cause: error });
  }
  throw new Error('Папка хранилища находится в Git-репозитории.');
}

function verifyProjectStorage(repo) {
  const env = { ...process.env, LC_ALL: 'C' };
  for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key];
  try {
    const root = execFileSync('git', ['-C', repo, 'rev-parse', '--show-toplevel'], { env, encoding: 'utf8' }).trim();
    if (root !== repo) throw new Error('Путь не является корнем Git.');
    for (const path of ['local-data/', 'local-data/drafts.json', 'local-data/media/example', 'local-data/.write-example']) {
      execFileSync('git', ['-C', repo, 'check-ignore', '--no-index', '-q', path], { env, stdio: 'pipe' });
    }
    const tracked = execFileSync('git', ['-C', repo, 'ls-files', '-z', '--', 'local-data'], { env });
    if (tracked.length) throw new Error('В local-data есть отслеживаемые Git файлы.');
  } catch (error) { throw new Error('Не удалось подтвердить защиту local-data от добавления в Git.', { cause: error }); }
}

export async function createDraftStore(directory, repositoryRoot) {
  if (!isAbsolute(directory) || !isAbsolute(repositoryRoot)) throw new Error('Требуются абсолютные пути.');
  const repo = await realpath(repositoryRoot); const path = resolve(directory);
  const parent = await realpath(dirname(path));
  const candidate = join(parent, path.split('/').at(-1));
  const inside = relative(repo, candidate);
  const projectLocalData = candidate === join(repo, 'local-data');
  if (!projectLocalData && (inside === '' || (!inside.startsWith('..' + '/') && inside !== '..' && !isAbsolute(inside)))) throw new Error('Хранилище должно находиться вне репозитория или в local-data.');
  if (projectLocalData) verifyProjectStorage(repo); else rejectGitRepository(parent);
  await mkdir(candidate, { mode: 0o700 }).catch(error => { if (error.code !== 'EEXIST') throw error; });
  const actual = await realpath(candidate);
  if (actual !== candidate) throw new Error('Символическая ссылка на хранилище запрещена.');
  if (!projectLocalData) rejectGitRepository(actual);
  const permissions = await stat(actual);
  if (!permissions.isDirectory() || (permissions.mode & 0o077)) throw new Error('Папка хранилища должна быть доступна только владельцу.');
  const file = join(actual, 'drafts.json');
  async function read() {
    let contents;
    try { const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW); try { const info = await handle.stat(); if (!info.isFile() || info.size > maxBytes) throw new Error('Файл хранилища повреждён или слишком велик.'); contents = await handle.readFile('utf8'); } finally { await handle.close(); } }
    catch (error) { if (error.code === 'ENOENT') throw new Error('Файл хранилища отсутствует; требуется проверка восстановления.'); throw error; }
    if (Buffer.byteLength(contents) > maxBytes) throw new Error('Файл хранилища слишком велик.');
    return validateState(JSON.parse(contents));
  }
  return {
    path: actual,
    async initialize() {
      return locked(actual, async () => {
        if (projectLocalData) verifyProjectStorage(repo);
        const entries = await import('node:fs/promises').then(fs => fs.readdir(actual));
        if (entries.some(name => name !== 'write.lock')) throw new Error('Папка не пуста: автоматическая инициализация запрещена.');
        await atomicWrite(file, JSON.stringify({ schemaVersion: 1, generation: 0, drafts: [] }));
      });
    },
    read,
    async replace(expectedGeneration, drafts, published = []) {
      return locked(actual, async () => {
        if (projectLocalData) verifyProjectStorage(repo);
        const current = await read();
        if (current.generation !== expectedGeneration) throw new Error('Черновики изменились в другой вкладке. Перечитайте их перед сохранением.');
        const history = [...published, ...(current.history || [])];
        const next = validateState({ schemaVersion: 1, generation: current.generation + 1, drafts, ...(history.length ? { history } : {}) });
        for (const draft of next.drafts) for (const media of [...draft.media, ...(draft.previousMedia || [])]) {
          const handle = await open(join(actual, 'media', media.hash), constants.O_RDONLY | constants.O_NOFOLLOW);
          try {
            const info = await handle.stat();
            if (!info.isFile() || info.size !== media.size) throw new Error('Вложение отсутствует или повреждено.');
            const bytes = await handle.readFile();
            if (createHash('sha256').update(bytes).digest('hex') !== media.hash) throw new Error('Вложение повреждено.');
          } finally { await handle.close(); }
        }
        const serialized = JSON.stringify(next);
        if (Buffer.byteLength(serialized) > maxBytes) throw new Error('Данные слишком велики для сохранения.');
        if (!isDeepStrictEqual(JSON.parse(serialized), next)) throw new Error('Данные нельзя сохранить без изменений.');
        await atomicWrite(file, serialized);
        return next;
      });
    },
  };
}
