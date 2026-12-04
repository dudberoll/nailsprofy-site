import React, { useEffect, useState } from 'react';

async function call(path: string) {
  const response = await fetch(`/__nailsprofi/auth/${path}`, { method: 'POST', headers: { 'X-Nailsprofi-Request': '1' } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Не удалось подключиться.');
  return data;
}

export function ChatGPTConnection() {
  const [account, setAccount] = useState<{ email: string | null; planType: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let mounted = true;
    async function refresh() {
      try {
        const result = await call('status');
        if (mounted) { setAccount(result.account); setPending(result.pending); setError(result.error || ''); }
      } catch (e) { if (mounted) setError(e instanceof Error ? e.message : 'Ошибка подключения.'); }
    }
    refresh();
    const timer = window.setInterval(refresh, 3000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);
  async function connect() {
    const popup = window.open('', '_blank');
    if (!popup) { setError('Разрешите всплывающие окна для входа.'); return; }
    try {
      setError(''); setPending(true);
      const result = await call('login');
      popup.location.replace(result.authUrl);
    } catch (e) { popup.close(); setPending(false); setError(e instanceof Error ? e.message : 'Ошибка входа.'); }
  }
  return <div className="chatgpt-connection">
    <div><strong>ChatGPT</strong><p role="status">{account ? `Подключён${account.email ? ` · ${account.email}` : ''}` : pending ? 'Ожидаем вход в браузере…' : 'Аккаунт не подключён'}</p>{error && <p role="alert">{error}</p>}</div>
    {!account && <button className="agent-demo__button" type="button" onClick={connect}>{pending ? 'Открыть вход снова' : 'Подключить ChatGPT'}</button>}
  </div>;
}
