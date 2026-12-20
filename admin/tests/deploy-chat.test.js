import { expect, test } from 'bun:test';
import { deployChats } from '../playground/deploy-chat.mjs';

const operation = { plan: { plans: [{ category: 'articles', action: 'create', record: { title: 'Статья' } }] } };

test('выпуск доступен только подтверждённому чату и только один раз', async () => {
  let started;
  const ready = new Promise(resolve => { started = resolve; });
  const calls = [];
  const chat = deployChats(async (method, params) => {
    calls.push({ method, params });
    if (method === 'thread/start') return { thread: { id: 'release' } };
    if (method === 'turn/start') return { turn: { id: 'turn' } };
    if (method === 'thread/name/set') started();
  }, '/project');
  let count = 0;
  const done = chat.begin(operation, async () => {}, async () => {
    count++;
    return { status: 'published', commit: 'a'.repeat(40) };
  });
  await ready;
  expect(calls[0].params).toMatchObject({ cwd: '/project', model: 'gpt-6.1-terra', ephemeral: false, sandbox: 'read-only' });
  expect(calls.find(call => call.method === 'turn/start').params).toMatchObject({ model: 'gpt-6.1-terra', effort: 'high' });
  const input = { threadId: 'release', turnId: 'turn', tool: 'publish_selected_release', arguments: {} };
  expect(await chat.call({ ...input, threadId: 'other' })).toBeNull();
  expect(await chat.call({ ...input, turnId: 'other' })).toBeNull();
  expect(await chat.call({ ...input, arguments: { path: '/other' } })).toBeNull();
  const results = await Promise.all([chat.call(input), chat.call(input)]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(results[0].contentItems[0].text).toContain('a'.repeat(40));
  chat.complete('release');
  await done;
  expect(await chat.call(input)).toBeNull();
  expect(count).toBe(1);
});

test('текстовый ответ без вызова инструмента не считается публикацией', async () => {
  const chat = deployChats(async method => {
    if (method === 'thread/start') return { thread: { id: 'release' } };
    if (method === 'turn/start') return { turn: { id: 'turn' } };
    if (method === 'thread/name/set') chat.complete('release');
  }, '/project');
  await expect(chat.begin(operation, async () => {}, async () => {})).rejects.toThrow('без запуска публикации');
});
