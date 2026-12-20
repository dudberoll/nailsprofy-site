import { test, expect } from 'bun:test';
import { inspectPublishedBase, readPublishedMaterials, reviewsUpdatedOn } from '../playground/published-base.mjs';

const hash = 'a6f42d300dd3fcdac6d288602b2e948a0598a457';
const fake = (release, resolved = hash, remote = hash) => async (command, args) => ({ stdout: command === 'ssh' ? release : args[0] === 'rev-parse' ? `${resolved}\n` : `${remote}\trefs/heads/main\n` });

test('определяет реальную основу и отличие от main без изменения Git и VPS', async () => {
  const release = '/var/www/nailsprofi/releases/20261201183214-a6f42d300dd3\n';
  const base = await inspectPublishedBase('/test', fake(release));
  expect(base.commit).toBe(hash);
  expect(base.releaseCreatedAt).toBe('2026-12-01T18:32:14.000Z');
  expect(base.matchesMain).toBe(true);
  expect((await inspectPublishedBase('/test', fake(release, hash, 'b'.repeat(40)))).matchesMain).toBe(false);
  await expect(inspectPublishedBase('/test', fake('/var/www/nailsprofi/other'))).rejects.toThrow('активный релиз');
  await expect(inspectPublishedBase('/test', fake('/var/www/nailsprofi/releases/20260230183214-a6f42d300dd3'))).rejects.toThrow('Дата');
  await expect(inspectPublishedBase('/test', fake(release, 'b'.repeat(40)))).rejects.toThrow('commit');
});

test('читает прежние компоненты без исполнения содержащегося в них кода', async () => {
  const sources = {
    'website/src/components/playground/MatteCards.astro': '---\nconst masterCards = [{ title: "A", level: "B", text: "C", experience: "D", photo: "/images/masters/a.webp" }];\n---\n',
    'website/src/components/ReviewsSection.astro': '---\nconst reviews = [{ name: "N", rating: "5", text: "T" }];\n---\n',
    'website/src/data/blogArticles.json': '[{"id":"article"}]',
  };
  const run = async (_cmd, args) => {
    if (args[0] === 'ls-tree') return { stdout: args[4] === 'website/src/data/blogArticles.json' ? args[4] : '' };
    const path = args[1].slice(hash.length + 1);
    return { stdout: sources[path] };
  };
  const data = await readPublishedMaterials('/test', hash, run);
  expect(data.legacyCategories).toEqual(['masters', 'reviews']);
  expect(data.masters[0].id).toBe('a');
  expect(data.reviews[0].id).toBe('site-review-1');
  sources['website/src/components/ReviewsSection.astro'] = '---\nconst reviews = [{ name: dangerous(), rating: "5", text: "T" }];\n---\n';
  await expect(readPublishedMaterials('/test', hash, run)).rejects.toThrow('Неподдерживаемое поле');
});

test('читает данные конкретного commit и отклоняет неоднозначные ID', async () => {
  const calls = [];
  const run = async (_cmd, args) => { calls.push(args); return { stdout: args[0] === 'ls-tree' ? args[4] : JSON.stringify([{ id: 'one' }, { id: 'two' }]) }; };
  const result = await readPublishedMaterials('/test', hash, run);
  expect(result.masters).toEqual([{ id: 'one' }, { id: 'two' }]);
  expect(calls.filter(args => args[0] === 'show').every(args => args[1].startsWith(`${hash}:`))).toBe(true);
  await expect(readPublishedMaterials('/test', hash, async (_cmd, args) => ({ stdout: args[0] === 'ls-tree' ? args[4] : '[{"id":"one"},{"id":"one"}]' }))).rejects.toThrow('идентификаторы');
  await expect(readPublishedMaterials('/test', hash, async () => { throw Error('missing'); })).rejects.toThrow('missing');
});

test('берёт фотографии из того же коммита и сохраняет порядок галереи', async () => {
  const tree = [
    ['100644 blob', '2 кремовый.webp'],
    ['100644 blob', '10.jpg'],
    ['100644 blob', 'деталь.AVIF'],
    ['120000 blob', '99.webp'],
    ['040000 tree', 'миниатюры.png'],
    ['100644 blob', 'описание.txt'],
  ].map(([mode, name]) => `${mode} ${hash}\twebsite/public/images/portfolio/${name}\0`).join('');
  const run = async (_cmd, args) => {
    if (args[0] === 'ls-tree' && args[1] === '-z') {
      expect(args[2]).toBe(hash);
      return { stdout: tree };
    }
    return { stdout: args[0] === 'ls-tree' ? args[4] : '[]' };
  };
  const { portfolio } = await readPublishedMaterials('/test', hash, run);
  expect(portfolio.map(item => item.id)).toEqual(['10.jpg', '2 кремовый.webp', 'деталь.AVIF']);
  expect(portfolio[1]).toEqual({
    id: '2 кремовый.webp', photo: '/images/portfolio/2 кремовый.webp', title: 'Работа №2', sourceHash: hash,
  });
});

test('дата отзывов относится к файлу в выбранном коммите и допускает отсутствие истории', async () => {
  const date = await reviewsUpdatedOn('/test', hash, async (command, args) => {
    expect(command).toBe('git');
    expect(args).toEqual(['log', '-1', '--format=%cs', hash, '--', 'website/src/data/reviews.json']);
    return { stdout: '2026-12-01\n' };
  });
  expect(date).toBe('2026-12-01');
  expect(await reviewsUpdatedOn('/test', hash, async () => ({ stdout: '' }))).toBeUndefined();
  expect(await reviewsUpdatedOn('/test', hash, async () => { throw Error(); })).toBeUndefined();
});
