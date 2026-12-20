import { test, expect } from 'bun:test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { draftApi } from '../playground/draft-api.mjs';

test('локальный API сохраняет черновик с фото и не изменяет опубликованные данные', async () => {
  const root = await mkdtemp(join(tmpdir(), 'draft-api-'));
  let server;
  try {
    execFileSync('git', ['init', '-q', root]); await writeFile(join(root, '.gitignore'), '/local-data/\n');
    await mkdir(join(root, 'website')); await writeFile(join(root, 'website', 'published.json'), '{"text":"original"}');
    let handler;
    server = createServer((req, res) => handler(req, res));
    draftApi({ root }).configureServer({ middlewares: { use(_path, fn) { handler = fn; } }, httpServer: server });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    async function request(path, data, customOrigin = origin) {
      const response = await fetch(origin + path, { method: 'POST', headers: { origin: customOrigin, 'x-nailsprofi-request': '1' }, body: JSON.stringify(data) });
      return { status: response.status, data: await response.json() };
    }
    expect((await request('/read', {}, 'http://example.test')).status).toBe(403);
    expect((await request('/read', {})).data.state.generation).toBe(0);
    const bytes = await sharp({ create: { width: 3, height: 3, channels: 3, background: '#fff' } }).png().toBuffer();
    const media = (await request('/media/save', { base64: bytes.toString('base64') })).data;
    const url = `${origin}/photo/${media.hash}.png`;
    expect((await fetch(url, { headers: { 'sec-fetch-site': 'cross-site' } })).status).toBe(403);
    const photo = await fetch(url, { headers: { 'sec-fetch-site': 'same-origin' } });
    expect(photo.headers.get('content-type')).toBe('image/png');
    expect(Buffer.from(await photo.arrayBuffer())).toEqual(bytes);
    const draft = { id: randomUUID(), category: 'masters', materialId: 'one', action: 'create', baseCommit: 'a'.repeat(40), base: null, value: { id: 'one' }, media: [media], revision: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
    expect((await request('/replace', { generation: 0, drafts: [draft] })).data.state.generation).toBe(1);
    expect((await request('/replace', { generation: 0, drafts: [] })).status).toBe(400);
    expect((await request('/read', {})).data.state.drafts[0]).toEqual(draft);
    expect(Buffer.from((await request('/media/read', { hash: media.hash })).data.base64, 'base64')).toEqual(bytes);
    const { readFile } = await import('node:fs/promises');
    expect(await readFile(join(root, 'website', 'published.json'), 'utf8')).toBe('{"text":"original"}');
  } finally { if (server) await new Promise(resolve => server.close(resolve)); await rm(root, { recursive: true, force: true }); }
});
