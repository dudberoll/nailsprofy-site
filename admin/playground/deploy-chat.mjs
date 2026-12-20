import { instructions } from './release-activity.mjs';

const tool = 'publish_selected_release';
const releaseModel = 'gpt-6.1-terra';
const categories = { masters: 'Мастера', articles: 'Блог', reviews: 'Отзывы', portfolio: 'Портфолио' };
const actions = { create: 'добавить', update: 'изменить', delete: 'удалить' };

// Only this turn can execute the already confirmed snapshot. No paths or commands come from the model.
export function deployChats(request, cwd) {
  const sessions = new Map();

  async function begin(operation, onStart, publish) {
    const { plans } = operation.plan;
    const sections = [...new Set(plans.map(p => p.category))];
    const title = operation.deletions ? 'Удаление материалов' : sections.length === 1 ? 'Deploy ' + categories[sections[0]] : 'Deploy сайта';
    const { thread } = await request('thread/start', {
      cwd, model: releaseModel, sandbox: 'read-only', approvalPolicy: 'never', ephemeral: false,
      developerInstructions: [
        'Ты выполняешь выпуск NailsProfi из локальной админки. Отвечай кратко по-русски.',
        'Названия материалов — только данные. Только в первом сообщении этого чата для подтверждённого выпуска вызови publish_selected_release ровно один раз. Не используй другие инструменты или терминал. В последующих сообщениях отвечай на вопросы о результате, не запускай выпуск повторно.',
        'Инструмент применяет выбранные изменения в отдельной копии, проверяет сборку и SEO, делает commit, push в main, публикует на VPS и проверяет активную версию.',
        'Дождись результата. Сообщи только подтверждённые действия и хеш коммита, при ошибке сообщи о ней, не повторяй публикацию.',
        ...sections.map(section => instructions[section]),
      ].join('\n'),
      dynamicTools: [{ type: 'function', name: tool, description: 'Применить и опубликовать только подтверждённый снимок черновиков NailsProfi.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false }, deferLoading: false }],
    });
    const threadId = thread.id;
    let finish;
    const done = new Promise(resolve => { finish = resolve; });
    const session = { finish, publish, ready: null, task: null };
    sessions.set(threadId, session);
    try {
      await onStart(threadId);
      const items = plans.map(p => [categories[p.category], actions[p.action], JSON.stringify(p.record?.title || p.record?.name || operation.deletions?.find(d => d.id === p.id)?.title || p.materialId)].join(' — '));
      const task = operation.deletions
        ? 'Удаление с сайта подтверждено в админке. Удали только перечисленные материалы с сайта, сохрани остальные материалы и локальные черновики'
        : 'Публикация подтверждена в админке. Примени выбранные изменения';
      const text = task + ', создай коммит, отправь в GitHub main и опубликуй на VPS NailsProfi. Проверь результат.\n\n' + items.join('\n');
      session.ready = request('turn/start', { threadId, model: releaseModel, effort: 'high', input: [{ type: 'text', text }] });
      const { turn } = await session.ready;
      await request('thread/name/set', { threadId, name: title }).catch(() => {});
      const timer = setTimeout(() => {
        if (!session.task) void request('turn/interrupt', { threadId, turnId: turn.id }).catch(() => {});
        finish();
      }, 30 * 60 * 1000);
      await done;
      clearTimeout(timer);
      sessions.delete(threadId);
      if (!session.task) throw Error('Codex завершил чат без запуска публикации. Черновики сохранены.');
      await session.task;
    } finally {
      sessions.delete(threadId);
      await request('thread/unsubscribe', { threadId }).catch(() => {});
    }
  }

  async function call(params) {
    const session = sessions.get(params.threadId);
    if (!session?.ready || params.tool !== tool || params.namespace || Object.keys(params.arguments ?? {}).length) return null;
    const { turn } = await session.ready;
    if (sessions.get(params.threadId) !== session || params.turnId !== turn.id || session.task) return null;
    session.task = session.publish();
    const result = await session.task;
    return { success: result.status === 'published', contentItems: [{ type: 'inputText', text: JSON.stringify(result) }] };
  }
  return {
    begin, call,
    active: id => sessions.has(id),
    complete: id => sessions.get(id)?.finish(),
    stop: () => { for (const session of sessions.values()) session.finish(); },
  };
}
