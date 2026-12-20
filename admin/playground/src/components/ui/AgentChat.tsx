import type { Release } from '../../drafts';
import React, { useEffect, useRef, useState } from 'react';
import { PanelLeft, Plus, X } from 'lucide-react';
import { AIResponse, AIResponseContent } from './AIResponse';
import { PromptInput } from './PromptInput';
import type { PromptModel } from './ModelPicker';
import { ChatGPTConnection } from './ChatGPTConnection';
import { CloudMascot } from './CloudMascot';
import './AgentChat.css';

type Message = { role: 'user' | 'assistant'; text: string; images?: string[]; error?: string };
type Thread = { id: string; title: string };
type Model = PromptModel & { isDefault?: boolean };
async function call(path: string, body: object = {}) {
  const response = await fetch(`/__nailsprofi/auth/${path}`, { method: 'POST', headers: { 'X-Nailsprofi-Request': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Не удалось связаться с Codex.');
  return data;
}

export function AgentChat({ active, theme, requestedThread, release }: { requestedThread?: string; release?: Release | null; active: boolean; theme: 'dark' | 'light' }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [models, setModels] = useState<Model[]>([]);
  const [model, setModel] = useState(() => { try { return localStorage.getItem('nailsprofi-agent-model') || ''; } catch { return ''; } });
  const [efforts, setEfforts] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem('nailsprofi-agent-efforts') || '{}') ?? {}; }
    catch { return {}; }
  });
  const current = models.find(item => item.id === model);
  const effort = current?.efforts.includes(efforts[model]) ? efforts[model] : current?.defaultEffort;
  function changeEffort(value: string) {
    const next = { ...efforts, [model]: value };
    setEfforts(next);
    try { localStorage.setItem('nailsprofi-agent-efforts', JSON.stringify(next)); } catch { /* Session only */ }
  }
  const [sidebar, setSidebar] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);
  const scrollArea = useRef<HTMLDivElement>(null);
  const scope = theme === 'dark' ? 'agent-ui dark' : 'agent-ui';
  async function refreshThreads(next?: string) {
    try {
      const result = await call('threads', { cursor: next });
      setThreads(previous => next ? [...previous, ...result.threads.filter((thread: Thread) => !previous.some(item => item.id === thread.id))] : result.threads);
      setCursor(result.nextCursor);
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось загрузить чаты.'); }
  }
  async function refreshModels() {
    try {
      const result = await call('models');
      setModels(result.models);
      setModel(previous => result.models.some((item: Model) => item.id === previous) ? previous : result.models.find((item: Model) => item.isDefault)?.id || result.models[0]?.id || '');
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось загрузить модели.'); }
  }
  useEffect(() => { if (active) { refreshThreads(); refreshModels(); } }, [active]);
  useEffect(() => { try { if (model) localStorage.setItem('nailsprofi-agent-model', model); } catch { /* Keep selection in memory. */ } }, [model]);
  useEffect(() => { if (active && messages.length && scrollArea.current) scrollArea.current.scrollTop = scrollArea.current.scrollHeight; }, [active, messages]);
  async function openThread(id: string) {
    if (running) return;
    setRunning(true); setError('');
    try { const result = await call('chat/read', { id }); setMessages(result.messages); setDeploying(result.deploying); setSelected(id); setSidebar(false); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось открыть чат.'); }
    finally { setRunning(false); }
  }
  useEffect(() => {
    if (active && requestedThread) void openThread(requestedThread);
  }, [active, requestedThread]);
  useEffect(() => {
    if (!active || !selected || !deploying) return;
    let stopped = false;
    let timer: number;
    async function refresh() {
      try {
        const data = await call('chat/read', { id: selected });
        if (stopped) return;
        setMessages(data.messages);
        setDeploying(data.deploying);
        if (!data.deploying) return;
      } catch {
        if (stopped) return;
      }
      timer = window.setTimeout(refresh, 2000);
    }
    void refresh();
    return () => { stopped = true; clearTimeout(timer); };
  }, [active, selected, deploying]);
  async function send(prompt: string, files: File[]) {
    if (running || (!prompt.trim() && !files.length)) return;
    const images = await Promise.all(files.map(file => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Не удалось прочитать фото.'));
      reader.readAsDataURL(file);
    })));
    setRunning(true); setError('');
    setMessages(previous => [...previous, { role: 'user', text: prompt, images }, { role: 'assistant', text: '' }]);
    let accepted = false;
    try {
      const started = await call('chat', { id: selected, prompt, model, effort, images });
      accepted = true;
      setSelected(started.id);
      for (;;) {
        const result = await call('chat/status', { id: started.id });
        setMessages(previous => previous.map((item, i) => i === previous.length - 1 ? { ...item, text: result.text, error: result.error } : item));
        if (!result.running) break;
        await new Promise(resolve => setTimeout(resolve, 750));
      }
      await refreshThreads();
    } catch (e) {
      if (!accepted) {
        setMessages(previous => previous.slice(0, -2));
        setError(e instanceof Error ? e.message : 'Ошибка связи.');
        throw e;
      }
      setMessages(previous => previous.map((item, i) => i === previous.length - 1 ? { ...item, error: e instanceof Error ? e.message : 'Ошибка связи.' } : item));
    } finally { setRunning(false); }
  }
  function newChat() { setDeploying(false); setSelected(null); setMessages([]); setError(''); setSidebar(false); }
  return <section className={`${scope} agent-demo`} aria-labelledby="agent-title" hidden={!active}>
    {sidebar && <aside className="agent-sidebar" aria-label="История чатов">
      <div className="agent-sidebar__header"><strong>Чаты</strong><button className="agent-icon" type="button" aria-label="Закрыть список чатов" onClick={() => setSidebar(false)}><X /></button></div>
      <button type="button" className="agent-new" disabled={running} onClick={newChat}><Plus /> Новый чат</button>
      <nav className="agent-chat-list" aria-label="Чаты проекта">{threads.map(thread => <button key={thread.id} type="button" disabled={running} aria-current={selected === thread.id ? 'page' : undefined} onClick={() => openThread(thread.id)} title={thread.title}>{thread.title}</button>)}{cursor && <button type="button" disabled={running} onClick={() => refreshThreads(cursor)}>Показать ещё</button>}</nav>
      <ChatGPTConnection />
    </aside>}
    <div className="agent-main">
      <header className="agent-demo__heading"><button className="agent-icon" type="button" aria-label={sidebar ? 'Скрыть чаты' : 'Показать чаты'} aria-expanded={sidebar} onClick={() => setSidebar(!sidebar)}><PanelLeft /></button><h1 id="agent-title">ИИ-агент</h1><button className="agent-icon agent-heading-new" type="button" disabled={running} aria-label="Новый чат" onClick={newChat}><Plus /></button></header>
      <div className="agent-demo__history" ref={scrollArea}>
        <div className="agent-conversation">
          {error && <p className="agent-error" role="alert">{error}</p>}
          {!messages.length && !deploying && (
            <div className="agent-demo__empty">
              <CloudMascot />
              <h2>Чем займёмся?</h2>
              <p>Обсудим сайт или начнём новую задачу.</p>
            </div>
          )}
          {messages.map((item, index) => item.role === 'user' ? <div className="agent-demo__user" key={index}><div className="agent-demo__message">{item.images?.length ? <div className="agent-message-images">{item.images.map((src, i) => <img key={i} src={src} alt={`Прикреплённое фото ${i + 1}`} />)}</div> : null}{item.text && <span>{item.text}</span>}</div></div> : <div className="agent-demo__turn" key={index} aria-label="Ответ агента">{item.error ? <p className="agent-error" role="alert">{item.error}</p> : item.text ? <AIResponse content={item.text} status="complete" modelName="" className="agent-response"><AIResponseContent /></AIResponse> : <p className="agent-thinking">Думаю…</p>}</div>)}
          {selected === release?.threadId && <p className="agent-thinking" role="status">{release.message}</p>}
          <span className="agent-demo__live" role="status">{running ? 'Загрузка или ответ агента' : ''}</span>
        </div>
      </div>
      <div className="agent-demo__composer"><PromptInput className="agent-prompt" onSend={({ text, files }) => send(text, files)} streaming={false} disabled={running || deploying || !model} allowAttachments dropOnPage={active} maxFiles={20} maxFileSizeMB={20} accept="image/jpeg,image/png,image/webp" models={models} model={model} onModelChange={setModel} effort={effort} onEffortChange={changeEffort} hint={false} placeholder="Спроси что угодно…" /><p>{models.length ? deploying ? 'Идёт публикация. Чат обновляется автоматически.' : 'Для публикации выберите черновики на главной и нажмите Deploy.' : <>Модели недоступны. <button type="button" onClick={refreshModels}>Обновить список</button></>}</p></div>
    </div>
  </section>;
}
