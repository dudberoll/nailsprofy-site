import { test, expect } from 'bun:test';
import { codexAuth, validateImages } from '../playground/codex-auth.mjs';

test('authentication endpoint rejects requests from other origins', async () => {
  let handler;
  codexAuth().configureServer({ middlewares: { use(_path, fn) { handler = fn; } }, httpServer: { address: () => ({ port: 5187 }), on() {} } });
  for (const origin of ['http://evil.example', 'http://localhost:5187', undefined]) {
    const response = { headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(body) { this.body = body; } };
    await handler({ method: 'POST', url: '/login', headers: { host: '127.0.0.1:5187', origin, 'x-nailsprofi-request': '1' } }, response);
    expect(response.statusCode).toBe(403);
  }
});


test('validates attached photos and rejects other input', () => {
  const png = 'data:image/png;base64,' + Buffer.from([137,80,78,71,13,10,26,10]).toString('base64');
  expect(validateImages([png])).toEqual([png]);
  expect(() => validateImages(['data:image/png;base64,YWJj'])).toThrow();
  expect(() => validateImages(['data:text/plain;base64,YWJj'])).toThrow();
  expect(validateImages(Array(20).fill(png))).toHaveLength(20);
  expect(() => validateImages(Array(21).fill(png))).toThrow();
});

import { checkedEffort, modelOptions } from '../playground/model-options.mjs';

test('выбор уровня учитывает возможности конкретной модели', () => {
  const model = {
    model: 'test',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['low', 'medium', 'high'].map(reasoningEffort => ({ reasoningEffort })),
  };
  expect(modelOptions(model).efforts).toEqual(['low', 'medium', 'high']);
  expect(checkedEffort(model)).toBe('low');
  expect(checkedEffort(model, 'high')).toBe('high');
  expect(() => checkedEffort(model, 'unsupported')).toThrow();
  model.supportedReasoningEfforts.shift();
  expect(checkedEffort(model)).toBe('medium');
  expect(() => checkedEffort(model, 'low')).toThrow();
  expect(modelOptions({ defaultReasoningEffort: 'high' }).efforts).toEqual(['high']);
});
