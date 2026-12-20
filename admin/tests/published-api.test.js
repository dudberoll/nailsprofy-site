import { test, expect } from 'bun:test';
import { publishedApi } from '../playground/published-api.mjs';

test('опубликованная основа доступна только локальной админке', async () => {
  let handler; let reads = 0;
  publishedApi({ root: '/test', inspect: async () => ({ commit: 'a'.repeat(40) }), read: async () => { reads++; return { reviews: [] }; } }).configureServer({ middlewares: { use(_path, fn) { handler = fn; } }, httpServer: { address: () => ({ port: 5187 }) } });
  const request = { method: 'POST', url: '/read', headers: { host: '127.0.0.1:5187', origin: 'http://127.0.0.1:5187', 'x-nailsprofi-request': '1' } };
  const response = () => ({ setHeader() {}, end(body) { this.body = body; } });
  const denied = response(); await handler({ ...request, headers: { ...request.headers, origin: 'http://evil.example' } }, denied);
  expect(denied.statusCode).toBe(403); expect(reads).toBe(0);
  const allowed = response(); await handler(request, allowed);
  expect(JSON.parse(allowed.body).materials.reviews).toEqual([]); expect(reads).toBe(1);
});
