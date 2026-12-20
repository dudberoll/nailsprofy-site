import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, readdir, readFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { publisher } from './publish.mjs';
import { mainSync } from './main-sync.mjs';
import { createDraftStore } from './draft-store.mjs';
import { createDraftMedia } from './draft-media.mjs';
import { prepareRelease, runPreparationAgent } from './prepare-release.mjs';

import { servePreview } from './local-preview.mjs';

const limit = 30 * 1024 * 1024;
const operationId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function readOperation(store, id) {
  if (typeof id !== 'string' || !operationId.test(id)) throw Error('Операция не найдена.');
  const handle = await open(join(store.path, 'operations', id, 'status.json'), constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > 200000) throw Error('Некорректный статус операции.');
    return JSON.parse(await handle.readFile('utf8'));
  } finally { await handle.close(); }
}
async function body(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Error('Запрос слишком большой.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

export function draftApi({ deploy, root = resolve(dirname(fileURLToPath(import.meta.url)), '../..') } = {}) {
  let opening;
  const previews = new Map();
  const running = new Set();

  function openPreview(store, id) {
    if (!previews.has(id)) {
      const start = servePreview(join(store.path, 'operations', id, 'site/website/dist'));
      previews.set(id, start);
      void start.then(({ server }) => server.once('close', () => previews.delete(id)), () => previews.delete(id));
    }
    return previews.get(id);
  }
  const site = mainSync(root);
  const release = publisher(root, site, deploy);
  async function openStore() {
    if (!opening) opening = (async () => {
      const directory = join(root, 'local-data');
      const store = await createDraftStore(directory, root);
      if ((await readdir(store.path)).length === 0) await store.initialize();
      const state = await store.read();
      const media = await createDraftMedia(directory, root);
      return { store, media, state };
    })().catch(error => { opening = undefined; throw error; });
    return opening;
  }
  return {
    name: 'nailsprofi-draft-storage',
    configureServer(server) {
      server.middlewares.use('/images', async (req, res, next) => {
        const path = req.url.split('?')[0];
        const match = /^\/(?:masters|portfolio|blog)\/[a-zA-Z0-9_.-]+\.(webp|png|jpe?g|avif)$/i.exec(path);
        if (!match || req.method !== 'GET') return next();
        try {
          const bytes = await site.image('/images' + path);
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Type', 'image/' + match[1].toLowerCase().replace(/^jpg$/, 'jpeg'));
          res.end(bytes);
        } catch { res.writeHead(404).end(); }
      });
      server.middlewares.use('/__nailsprofi/drafts', async (req, res) => {
        const address = server.httpServer?.address(); const host = req.headers.host;
        res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
        if (typeof address !== 'object' || !address || host !== `127.0.0.1:${address.port}`) { res.statusCode = 403; res.end('{}'); return; }
        const preview = /^\/preview\/([0-9a-f-]+)$/.exec(req.url);
        if (preview && req.method === 'GET') {
          if (req.headers['sec-fetch-site'] !== 'same-origin') { res.writeHead(403).end('{}'); return; }
          try {
            const { store } = await openStore();
            const status = await readOperation(store, preview[1]);
            if (status.status !== 'ready' || !/^\/(?:portfolio\/|blog\/(?:[a-z0-9-]+\/)?)?$/.test(status.route)) throw Error('Предпросмотр ещё не готов.');
            const { origin } = await openPreview(store, preview[1]);
            res.writeHead(302, { Location: origin + status.route }).end();
          } catch { res.writeHead(404).end('{}'); }
          return;
        }
        const photo = /^\/photo\/([a-f0-9]{64})\.(jpeg|png|webp)$/.exec(req.url);
        if (photo && req.method === 'GET') {
          res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          if (req.headers['sec-fetch-site'] !== 'same-origin') { res.statusCode = 403; res.end('{}'); return; }
          try {
            const { media } = await openStore();
            const bytes = await media.get(photo[1]);
            res.setHeader('Content-Type', `image/${photo[2]}`);
            res.end(bytes);
          } catch { res.statusCode = 404; res.end('{}'); }
          return;
        }
        if (req.headers.origin !== `http://${host}` || req.headers['x-nailsprofi-request'] !== '1' || req.method !== 'POST') { res.statusCode = 403; res.end('{}'); return; }
        if (!['/publish', '/publish/status', '/base', '/check-main', '/sync-main', '/read', '/replace', '/media/save', '/media/read', '/prepare', '/prepare/status'].includes(req.url)) { res.statusCode = 404; res.end('{}'); return; }
        try {
          const input = await body(req); const { store, media } = await openStore();
          let result;
          if (req.url === '/publish') result = await release.start(store, media, input);
          else if (req.url === '/publish/status') {
            try {
              result = JSON.parse(await readFile(join(store.path, 'publish.json'), 'utf8'));
              if (result.status === 'running' && !release.busy) {
                result = { ...result, status: 'failed', message: 'Связь с публикацией прервана. Сверьте GitHub и VPS.' };
              }
            } catch (error) {
              if (error.code !== 'ENOENT') throw error;
              result = null;
            }
          }
          else if (req.url === '/base') result = await site.local();
          else if (req.url === '/check-main') result = await site.check();
          else if (req.url === '/sync-main') result = await site.sync();
          else if (req.url === '/read') result = { path: store.path, state: await store.read() };
          else if (req.url === '/replace') result = { state: await store.replace(input.generation, input.drafts) };
          else if (req.url === '/media/save') {
            if (typeof input.base64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(input.base64)) throw Error('Некорректная фотография.');
            const bytes = Buffer.from(input.base64, 'base64');
            if (bytes.toString('base64') !== input.base64) throw Error('Некорректная фотография.');
            result = await media.put(bytes);
          } else if (req.url === '/media/read') {
            const bytes = await media.get(input.hash); result = { base64: bytes.toString('base64') };
          } else if (req.url === '/prepare') {
            const operation = await prepareRelease({ root, store, media, selected: input.selected, site: await site.local() });
            running.add(operation.id);
            void runPreparationAgent(operation).catch(() => {}).finally(() => running.delete(operation.id));
            result = { id: operation.id };
          } else {
            result = await readOperation(store, input.id);
            if (['prepared-for-agent', 'running', 'building'].includes(result.status) && !running.has(input.id)) {
              result = { ...result, status: 'failed', error: 'Подготовка была прервана. Запустите предпросмотр снова.' };
            }
          }
          res.end(JSON.stringify(result));
        } catch (error) {
          res.statusCode = 400; res.end(JSON.stringify({ error: error.message || 'Не удалось сохранить данные.' }));
        }
      });
    },
  };
}
