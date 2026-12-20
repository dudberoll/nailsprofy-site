import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectPublishedBase, readPublishedMaterials } from './published-base.mjs';

export function publishedApi({ root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), inspect = inspectPublishedBase, read = readPublishedMaterials } = {}) {
  let pending;
  return {
    name: 'nailsprofi-published-base',
    configureServer(server) {
      server.middlewares.use('/__nailsprofi/published', async (req, res) => {
        const address = server.httpServer?.address();
        const host = req.headers.host;
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'application/json');
        if (typeof address !== 'object' || !address || host !== `127.0.0.1:${address.port}` || req.headers.origin !== `http://${host}` || req.headers['x-nailsprofi-request'] !== '1' || req.method !== 'POST') {
          res.statusCode = 403; res.end('{}'); return;
        }
        if (req.url !== '/read') { res.statusCode = 404; res.end('{}'); return; }
        try {
          if (!pending) pending = (async () => { const base = await inspect(root); return { base, materials: await read(root, base.commit) }; })().finally(() => { pending = undefined; });
          res.end(JSON.stringify(await pending));
        } catch {
          res.statusCode = 503;
          res.end(JSON.stringify({ error: 'Не удалось проверить опубликованную основу. Изменения не подготовлены.' }));
        }
      });
    },
  };
}
