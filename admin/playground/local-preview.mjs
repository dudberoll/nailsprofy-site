import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';

const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
};
const privacyPolicy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'";

export async function servePreview(directory) {
  const dist = await realpath(directory);
  if (dist !== directory) throw Error('Каталог предпросмотра изменился.');
  let host;
  let timeout;
  function extend() {
    clearTimeout(timeout);
    timeout = setTimeout(() => { server.close(); server.closeAllConnections(); }, 30 * 60 * 1000).unref();
  }

  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', privacyPolicy);
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.headers.host !== host || !['GET', 'HEAD'].includes(req.method)) { res.writeHead(403).end(); return; }
    extend();
    let input;
    try {
      const url = decodeURIComponent(new URL(req.url, `http://${host}`).pathname);
      input = resolve(dist, '.' + url);
      if (input !== dist && !input.startsWith(dist + sep)) { res.writeHead(404).end(); return; }
      if ((await stat(input)).isDirectory()) input = join(input, 'index.html');
      if (await realpath(input) !== input) throw Error();
      const info = await stat(input);
      if (!info.isFile() || !Object.hasOwn(contentTypes, extname(input))) throw Error();
      res.writeHead(200, { 'Content-Type': contentTypes[extname(input)], 'Content-Length': info.size });
    } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Страница не найдена'); return; }
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = createReadStream(input);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  server.unref();
  host = `127.0.0.1:${server.address().port}`;
  extend();
  server.once('close', () => clearTimeout(timeout));
  return { origin: `http://${host}`, server };
}
