import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readPublishedMaterials, reviewsUpdatedOn } from './published-base.mjs';

const execute = promisify(execFile);
const ref = 'refs/nailsprofi/admin-main';

export function mainSync(root) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
  const git = async (...args) => (await execute('git', args, { cwd: root, env, timeout: 15000 })).stdout.trim();
  let cached, pending;

  async function read(commit) {
    if (cached?.base.commit === commit) return cached;
    const [materials, date] = await Promise.all([readPublishedMaterials(root, commit), reviewsUpdatedOn(root, commit)]);
    const reviewsUpdatedOnDate = materials.legacyCategories.includes('reviews') ? undefined : date;
    return { base: { commit, reviewsUpdatedOn: reviewsUpdatedOnDate }, materials };
  }

  async function local() {
    const saved = await git('for-each-ref', '--format=%(objectname)', ref);
    const commit = saved || await git('rev-parse', '--verify', 'HEAD^{commit}');
    const result = await read(commit);
    cached = result;
    return result;
  }

  async function check() {
    const remote = await git('ls-remote', '--exit-code', 'origin', 'refs/heads/main');
    const commit = /^([a-f0-9]{40})\s+refs\/heads\/main$/.exec(remote)?.[1];
    if (!commit) throw Error('Не удалось определить версию main.');
    return { commit };
  }

  async function download() {
    // Fetch only main. Keep the editor checkout and the last usable snapshot intact.
    await execute('git', ['fetch', '--no-tags', '--no-recurse-submodules', '--no-write-fetch-head',
      'origin', '+refs/heads/main:refs/remotes/origin/main'], { cwd: root, env, timeout: 180000 });
    const commit = await git('rev-parse', '--verify', 'refs/remotes/origin/main^{commit}');
    const result = await read(commit);
    await git('update-ref', ref, commit);
    cached = result;
    return result;
  }

  function sync() {
    return pending ??= download().finally(() => { pending = undefined; });
  }

  async function image(path) {
    const { base } = cached || await local();
    const result = await execute('git', ['cat-file', 'blob', base.commit + ':website/public' + path],
      { cwd: root, encoding: 'buffer', maxBuffer: 32 * 1024 * 1024, timeout: 15000 });
    return result.stdout;
  }

  return { local, check, sync, image };
}
