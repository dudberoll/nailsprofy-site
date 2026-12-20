import { test, expect } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createDraftStore } from '../playground/draft-store.mjs';
import { publicationRows, verifyRelease } from '../playground/release-activity.mjs';

test('история хранит адрес новой фотографии, удаление и точный коммит после перезапуска', async () => {
  const root = await mkdtemp(join(tmpdir(), 'admin-history-'));
  try {
    const repo = join(root, 'repo');
    await mkdir(repo);
    const open = () => createDraftStore(join(root, 'data'), repo);
    const store = await open();
    await store.initialize();
    const commit = 'a'.repeat(40);
    const plans = [
      { id: 'one', revision: 1, category: 'portfolio', action: 'update', materialId: 'old.webp', images: [{ path: '/images/portfolio/new.webp' }] },
      { id: 'two', revision: 2, category: 'reviews', action: 'delete', materialId: 'r' },
    ];
    const rows = publicationRows({ plans }, [
      { ...plans[0], value: { title: 'Работа' } },
      { ...plans[1], base: { name: 'Автор', text: 'Текст', rating: '5' } },
    ], commit);
    await store.replace(0, [], rows);
    await store.replace(1, []);
    const { history } = await (await open()).read();
    expect(history[0].materialId).toBe('new.webp');
    expect(history[1].commit).toBe(commit);
    expect(history[1].action).toBe('delete');
    expect(history[1].actions.join(' ')).not.toContain('проверил имя');
    await expect(store.replace(1, [], rows)).rejects.toThrow('другой вкладке');
    expect((await store.read()).history).toHaveLength(2);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('публикация блокируется при неверном canonical, запрете обхода или отсутствии URL в sitemap', async () => {
  const dist = await mkdtemp(join(tmpdir(), 'admin-seo-'));
  const url = 'https://nailsprofi.ru/';
  const plan = { expected: {}, plans: [{ category: 'reviews', action: 'create', route: '/', record: { name: 'Имя', rating: '5', text: 'Отлично' } }] };
  const page = '<head><title>Салон</title><link rel="canonical" href="' + url + '"><meta name="description" content="Салон">' +
    ['title', 'description', 'url', 'image'].map(k => '<meta property="og:' + k + '" content="' + url + '">').join('') + '</head>Имя 5 Отлично';
  const save = (file, value) => writeFile(join(dist, file), value);
  try {
    await save('index.html', page);
    await save('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + url + 'sitemap.xml');
    await save('sitemap.xml', '<loc>' + url + '</loc>');
    await verifyRelease(dist, plan);
    await save('index.html', page.replace('href="' + url, 'href="' + url + 'wrong'));
    await expect(verifyRelease(dist, plan)).rejects.toThrow('SEO');
    await save('index.html', page);
    await save('sitemap.xml', '<urlset/>');
    await expect(verifyRelease(dist, plan)).rejects.toThrow('sitemap');
    await save('robots.txt', 'User-agent: *\nDisallow: /\nSitemap: ' + url + 'sitemap.xml');
    await expect(verifyRelease(dist, plan)).rejects.toThrow('robots');
  } finally { await rm(dist, { recursive: true, force: true }); }
});
