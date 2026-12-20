import { deployChats } from './deploy-chat.mjs';
import { modelOptions, checkedEffort } from './model-options.mjs';
import { maxPhotoBytes } from './photo-policy.mjs';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

export function localCodex() {
  const bundled = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
  return existsSync(bundled) ? bundled : 'codex';
}

export function codexAuth() {
  let process, ready, login, failure;
  let nextId = 0;
  const chats = new Map();
  const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const pending = new Map();
  function request(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error('Codex не ответил вовремя.')); }, 15000);
      pending.set(id, { resolve, reject, timer });
      process.stdin.write(JSON.stringify({ id, method, params }) + '\n');
    });
  }
  const releases = deployChats(request, projectRoot);
  async function deploy(operation, onStart, publish) {
    await start();
    return releases.begin(operation, onStart, publish);
  }
  async function start() {
    if (ready) return ready;
    ready = (async () => {
      const env = { ...globalThis.process.env };
      delete env.CODEX_HOME;
      process = spawn(localCodex(), ['app-server'], { env, stdio: ['pipe', 'pipe', 'ignore'] });
      const close = () => {
        releases.stop();
        for (const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error('Локальный Codex остановлен.')); }
        pending.clear(); ready = undefined; login = undefined;
        for (const chat of chats.values()) if (chat.running) { chat.running = false; chat.status = 'failed'; chat.error = 'Локальный Codex остановлен.'; }
      };
      process.on('error', close); process.on('exit', close);
      createInterface({ input: process.stdout }).on('line', line => {
        let msg; try { msg = JSON.parse(line); } catch { return; }
        if (msg.method === 'item/tool/call' && msg.id != null) {
          const child = process;
          void releases.call(msg.params).catch(() => null).then(result => {
            if (child.stdin.writable) child.stdin.write(JSON.stringify({ id: msg.id, result: result ?? {
              success: false, contentItems: [{ type: 'inputText', text: 'Нет доступной подтверждённой операции.' }],
            } }) + '\n');
          });
          return;
        }
        if (msg.method && msg.id != null) {
          process.stdin.write(JSON.stringify({ id: msg.id, error: { code: -32601, message: 'Not supported' } }) + '\n');
          return;
        }
        if (msg.id != null && pending.has(msg.id)) {
          const p = pending.get(msg.id); pending.delete(msg.id); clearTimeout(p.timer);
          if (msg.error) p.reject(new Error(msg.error.message?.includes('already has an active writer') ? 'Чат сейчас занят приложением Codex. Передача между приложением и админкой пока не поддерживается.' : 'Codex не смог выполнить запрос.')); else p.resolve(msg.result);
        }
        if (msg.method === 'item/agentMessage/delta') {
          for (const chat of chats.values()) if (chat.threadId === msg.params?.threadId && chat.running) chat.text += msg.params.delta;
        }
        if (msg.method === 'turn/completed') {
          releases.complete(msg.params?.threadId);
          for (const chat of chats.values()) if (chat.threadId === msg.params?.threadId && chat.running) {
            chat.status = msg.params.turn.status;
            if (chat.status !== 'completed') chat.error = msg.params.turn.error?.message?.includes('model_not_in_accessible_catalog') ? 'Выбранная модель недоступна для подключённого аккаунта Codex.' : 'Codex не завершил ответ.';
            request('thread/unsubscribe', { threadId: chat.threadId }).then(() => { chat.running = false; chat.resumed = false; }).catch(() => { chat.running = false; chat.error = 'Не удалось освободить чат для Codex.'; });
          }
        }
        if (msg.method === 'account/login/completed' && login?.loginId === msg.params?.loginId) {
          failure = msg.params.success ? undefined : 'Вход не завершён. Попробуйте ещё раз.'; login = undefined;
        }
      });
      await request('initialize', { capabilities: { experimentalApi: true }, clientInfo: { name: 'nailsprofi_admin', title: 'NailsProfi', version: '0.1.0' } });
      process.stdin.write(JSON.stringify({ method: 'initialized', params: {} }) + '\n');
    })().catch(error => { ready = undefined; throw error; });
    return ready;
  }
  return {
    name: 'nailsprofi-codex-auth',
    api: { deploy },
    configureServer(server) {
      server.middlewares.use('/__nailsprofi/auth', async (req, res) => {
        const address = server.httpServer?.address();
        const host = req.headers.host;
        const allowed = typeof address === 'object' && address && host === `127.0.0.1:${address.port}` && req.headers.origin === `http://${host}` && req.headers['x-nailsprofi-request'] === '1';
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'application/json');
        if (!allowed || req.method !== 'POST') { res.statusCode = 403; res.end('{}'); return; }
        try {
          await start();
          if (req.url === '/status') {
            const result = await request('account/read', { refreshToken: false });
            const account = result.account?.type === 'chatgpt' ? { email: result.account.email, planType: result.account.planType } : null;
            res.end(JSON.stringify({ account, pending: Boolean(login), error: failure }));
          } else if (req.url === '/login') {
            if (!login) { failure = undefined; login = await request('account/login/start', { type: 'chatgpt' }); }
            const url = new URL(login.authUrl);
            if (url.protocol !== 'https:' || !['auth.openai.com', 'chatgpt.com'].includes(url.hostname)) throw new Error('Не удалось открыть вход ChatGPT.');
            res.end(JSON.stringify({ authUrl: url.href }));
          } else if (req.url === '/models') {
            const result = await request('model/list', { limit: 100 });
            res.end(JSON.stringify({ models: result.data.filter(m => !m.hidden).map(modelOptions) }));
          } else if (req.url === '/threads') {
            let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 20000) throw new Error('Слишком большой запрос.'); }
            const body = JSON.parse(raw || '{}');
            const result = await request('thread/list', { cwd: projectRoot, sortKey: 'updated_at', limit: 50, cursor: body.cursor || null, currentAccountOnly: true });
            res.end(JSON.stringify({ threads: result.data.map(t => ({ id: t.id, title: t.name || t.preview || 'Новый чат' })), nextCursor: result.nextCursor }));
          } else if (req.url === '/chat' || req.url === '/chat/status' || req.url === '/chat/read') {
            let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 540 * 1024 * 1024) throw new Error('Слишком большой запрос.'); }
            const body = JSON.parse(raw || '{}');
            if (req.url === '/chat/read') {
              if (typeof body.id !== 'string') throw new Error('Чат не найден.');
              const result = await request('thread/read', { threadId: body.id, includeTurns: false });
              if (result.thread.cwd !== projectRoot) throw new Error('Чат принадлежит другому проекту.');
              let cursor = null; const allTurns = [];
              do { const page = await request('thread/turns/list', { threadId: body.id, limit: 50, cursor, sortDirection: 'asc', itemsView: 'full' }); allTurns.push(...page.data); cursor = page.nextCursor; if (allTurns.length > 5000) throw new Error('История слишком длинная для отображения.'); } while (cursor);
              const messages = allTurns.flatMap(turn => turn.items.flatMap(item => item.type === 'userMessage' ? [{ role: 'user', text: item.content.filter(x => x.type === 'text').map(x => x.text).join('\n'), images: item.content.filter(x => x.type === 'image' && /^data:image\/(png|jpeg|webp);base64,/.test(x.url)).map(x => x.url) }] : item.type === 'agentMessage' && item.text ? [{ role: 'assistant', text: item.text }] : []));
              res.end(JSON.stringify({ messages, deploying: releases.active(body.id) }));
            } else if (req.url === '/chat') {
              if (typeof body.prompt !== 'string' || body.prompt.length > 12000) throw new Error('Слишком длинное сообщение.');
              const images = validateImages(body.images);
              if (!body.prompt.trim() && !images.length) throw new Error('Введите сообщение или добавьте фото.');
              const account = await request('account/read', { refreshToken: false });
              if (account.account?.type !== 'chatgpt') throw new Error('Сначала подключите ChatGPT.');
              const catalog = await request('model/list', { limit: 100 });
              const model = catalog.data.find(m => !m.hidden && m.model === body.model);
              if (!model) throw new Error('Выберите доступную модель Codex.');
              const effort = checkedEffort(model, body.effort);
              const serviceTier = model.serviceTiers.some(t => t.id === 'fast') ? 'fast' : 'default';
              if (releases.active(body.id)) throw Error('Дождитесь окончания публикации.');
              let chat = body.id && chats.get(body.id);
              if (body.id && (!chat || !chat.resumed)) {
                const prior = await request('thread/read', { threadId: body.id, includeTurns: false });
                if (prior.thread.cwd !== projectRoot) throw new Error('Чат принадлежит другому проекту.');
                await request('thread/resume', { threadId: body.id, model: model.model, serviceTier, sandbox: 'read-only', approvalPolicy: 'never', excludeTurns: true });
                chat = { id: body.id, threadId: body.id, running: false, resumed: true }; chats.set(chat.id, chat);
              }
              if (!chat) {
                const thread = await request('thread/start', { model: model.model, serviceTier, cwd: projectRoot, sandbox: 'read-only', approvalPolicy: 'never', ephemeral: false, developerInstructions: 'Отвечай по-русски. Ты работаешь только в режиме чтения. Не выполняй публикацию, push или изменения файлов. Не утверждай, что выполнил действия, которые не выполнял.' });
                chat = { id: thread.thread.id, threadId: thread.thread.id, running: false, resumed: true }; chats.set(chat.id, chat);
              }
              if (chat.running) throw new Error('Дождитесь завершения ответа.');
              chat.running = true; chat.text = ''; chat.error = ''; chat.status = 'running';
              try { await request('turn/start', { threadId: chat.threadId, model: model.model, effort, serviceTier, input: [...(body.prompt.trim() ? [{ type: 'text', text: body.prompt }] : []), ...images.map(url => ({ type: 'image', url }))] }); }
              catch (e) { chat.running = false; throw e; }
              res.end(JSON.stringify({ id: chat.id }));
            } else {
              const chat = chats.get(body.id);
              if (!chat) throw new Error('Чат не найден. Начните новый чат.');
              res.end(JSON.stringify({ text: chat.text, running: chat.running, status: chat.status, error: chat.error }));
            }
          } else { res.statusCode = 404; res.end('{}'); }
        } catch (error) { res.statusCode = 500; res.end(JSON.stringify({ error: error.message || 'Не удалось подключиться к локальному Codex.' })); }
      });
      server.httpServer?.on('close', () => process?.kill());
    },
  };
}

export function validateImages(images = []) {
  if (!Array.isArray(images) || images.length > 20) throw new Error('Можно прикрепить не более 20 фотографий.');
  return images.map(url => {
    if (typeof url !== 'string' || url.length > 28 * 1024 * 1024) throw new Error(photoSizeError);
    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);
    if (!match) throw new Error('Выберите фото JPG, PNG или WebP.');
    const data = Buffer.from(match[2], 'base64');
    const valid = match[1] === 'jpeg' ? data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) : match[1] === 'png' ? data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : data.subarray(0, 4).toString() === 'RIFF' && data.subarray(8, 12).toString() === 'WEBP';
    if (!valid || data.length > maxPhotoBytes || data.toString('base64') !== match[2]) throw new Error('Не удалось прочитать фото. Выберите JPG, PNG или WebP до 20 МБ.');
    return url;
  });
}
