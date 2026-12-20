import { deletionTargets, checkDeletionTargets } from './publication-delete.mjs';
import { publicationRows, verifyRelease } from './release-activity.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join, dirname } from 'node:path';
import { mkdir, copyFile, unlink, writeFile, rename, rm } from 'node:fs/promises';
import { inspectPublishedBase } from './published-base.mjs';
import { prepareRelease, applySelected } from './prepare-release.mjs';

const execute = promisify(execFile);
const components = {
  masters: 'website/src/components/playground/MatteCards.astro',
  reviews: 'website/src/components/ReviewsSection.astro',
  articles: 'website/src/components/BlogArticle.astro',
};

export async function publish(operation, { store, site, report, run = execute, inspect = inspectPublishedBase, prepare = applySelected }) {
  const { root, directory, baseCommit, selected, plan, deletions } = operation;
  const cwd = join(directory, 'release');
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
  for (const key of Object.keys(env)) {
    if (/^(GIT_(?!TERMINAL_PROMPT)|DEPLOY_|SITE_ROOT$|SITE_URL$|SSH_CONFIG$)/.test(key)) delete env[key];
  }
  const options = { cwd, env, timeout: 300000, maxBuffer: 16 * 1024 * 1024 };
  const git = async (...args) => (await run('git', args, options)).stdout.trim();
  const verifyBase = async () => {
    const current = await inspect(root);
    if (!current.matchesMain || current.commit !== baseCommit) throw Error('Версии GitHub, VPS и админки расходятся. Сначала сверьте их.');
  };
  let stage = 'Проверяем GitHub и VPS';
  let commit, pushed = false, verified = false;
  async function progress(message) {
    stage = message;
    await report({ status: 'running', message, commit });
  }
  try {
    await progress(stage);
    await verifyBase();
    await progress('Codex готовит изменения и проверяет сборку');
    const result = await prepare(operation);
    if (result.status !== 'ready') throw Error('Сборка не завершена.');
    await progress('Проверяем выбранные изменения в чистой копии main');
    const remote = (await run('git', ['remote', 'get-url', 'origin'], { ...options, cwd: root })).stdout.trim();
    await run('git', ['clone', '--local', '--no-checkout', root, cwd], { ...options, cwd: root });
    await git('remote', 'set-url', 'origin', remote);
    await git('switch', '-C', 'main', baseCommit);
    const files = new Set(result.files);
    for (const part of plan.plans) {
      if (plan.legacy.includes(part.category) || (part.category === 'articles' && part.images.length)) {
        files.add(components[part.category]);
      }
    }
    for (const file of files) {
      await mkdir(dirname(join(cwd, file)), { recursive: true });
      await copyFile(join(directory, 'site', file), join(cwd, file));
    }
    for (const file of plan.removes) await unlink(join(cwd, file));
    await git('add', '--', ...files, ...plan.removes);
    await git('commit', '-m', deletions ? 'Удалить выбранные материалы с сайта NailsProfi' : 'Обновить материалы NailsProfi из админки');
    commit = await git('rev-parse', 'HEAD');
    await run('bun', ['install', '--frozen-lockfile'], options);
    await run('bun', ['run', 'check'], options);
    await progress('Проверяем материалы, SEO и карту сайта');
    await verifyRelease(join(cwd, 'website/dist'), plan);
    if (await git('status', '--porcelain')) throw Error('После проверки появились посторонние изменения.');
    await verifyBase();
    const state = await store.read();
    if (deletions) checkDeletionTargets(state, deletions);
    else if (!selected.every(s => state.drafts.some(d => s.id === d.id && s.revision === d.revision))) {
      throw Error('Выбранные черновики изменились. Выберите их заново.');
    }
    await progress('Отправляем изменения в GitHub');
    await git('push', 'origin', 'HEAD:refs/heads/main');
    pushed = true;
    await progress('Загружаем сайт на VPS и проверяем страницы');
    await run('bash', [join(root, 'deploy/deploy.sh'), 'publish'], {
      ...options, timeout: 900000, env: { ...env, NAILSPROFI_RELEASE_DIR: cwd, EXPECTED_BASE: baseCommit },
    });
    const active = await inspect(cwd, undefined, root);
    if (!active.matchesMain || active.commit !== commit) throw Error('Новая версия VPS не подтверждена.');
    verified = true;
    await progress('Обновляем данные админки');
    const synced = await site.sync();
    if (synced.base.commit !== commit) throw Error('После публикации main изменился.');
    const current = await store.read();
    const remaining = deletions ? current.drafts : current.drafts.filter(d => !selected.some(s => s.id === d.id && s.revision === d.revision));
    await store.replace(current.generation, remaining, publicationRows(plan, deletions ?? state.drafts, commit));
    await report({ status: 'published', commit, message: deletions ? 'Выбранные материалы удалены с сайта. Версия на VPS проверена.' : 'Сайт обновлён на VPS. Сборка, страницы и активная версия проверены.' });
  } catch (error) {
    const message = verified ? 'Сайт опубликован, но админка не обновилась. Сверьте черновики перед повтором.'
      : pushed ? 'Изменения отправлены в GitHub. Публикация на VPS не подтверждена. Сверьте версии перед повтором.'
      : error.cmd ? stage + ' — ошибка. Проверьте журнал операции.' : error.message;
    await report({ status: 'failed', message, commit });
    await writeFile(join(directory, 'publish.log'), [stage, error.message, error.stderr, error.stdout].join('\n'), { mode: 0o600 });
  } finally {
    await rm(cwd, { recursive: true, force: true });
    await rm(join(directory, 'site'), { recursive: true, force: true });
  }
}

export function publisher(root, site, deploy) {
  let busy = false;
  return {
    get busy() { return busy; },
    async start(store, media, input) {
      if (busy) throw Error('Публикация уже идёт.');
      const deleting = input.confirm === 'delete-from-site';
      if (!deleting && (input.confirm !== 'commit-push-main-publish-vps' || input.publications !== undefined)) throw Error('Подтвердите публикацию.');
      if (!deploy) throw Error('Не подключён чат публикации Codex.');
      busy = true;
      const lock = join(store.path, 'publish.lock');
      try { await mkdir(lock); }
      catch { busy = false; throw Error('Публикация занята или прервана. Проверьте состояние выпуска.'); }
      const finish = async () => {
        await rm(lock, { recursive: true, force: true });
        busy = false;
      };
      try {
        const local = await site.local();
        const deletions = deleting ? await deletionTargets(root, local, await store.read(), input) : undefined;
        const selected = deletions?.map(({ id, revision }) => ({ id, revision })) ?? input.selected;
        const operation = await prepareRelease({ root, store, media, selected, site: local, deletions });
        let threadId, latest;
        const report = async data => {
          latest = data;
          const status = JSON.stringify({ ...data, threadId, id: operation.id, time: Date.now() });
          const temp = join(store.path, 'publish.tmp');
          await writeFile(temp, status, { mode: 0o600 });
          await rename(temp, join(store.path, 'publish.json'));
          await writeFile(join(operation.directory, 'publish.json'), status, { mode: 0o600 });
        };
        await report({ status: 'running', message: 'Готовим выпуск' });
        void deploy(operation, async id => {
          threadId = id;
          await report({ status: 'running', message: deleting ? 'Codex получил задание на удаление' : 'Codex получил выбранные черновики' });
        }, async () => {
          await publish(operation, { store, site, report });
          return latest;
        }).catch(async error => {
          if (latest?.status === 'running') await report({ status: 'failed', message: error.message });
        }).finally(finish).catch(error => console.error(error.message));
        return { id: operation.id };
      } catch (error) { await finish(); throw error; }
    },
  };
}
