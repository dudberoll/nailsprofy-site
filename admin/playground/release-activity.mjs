import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const origin = 'https://nailsprofi.ru';
const categories = { Советы: 'sovety', Маникюр: 'manikyur', Педикюр: 'pedikyur', Волосы: 'volosy', Брови: 'brovi' };
export const instructions = {
  articles: 'Статьи: сохрани ID, slug, адрес и дату из record, категорию, заголовок, описание, время чтения, абзацы, советы и варианты фото. Title, description, Open Graph и BlogPosting формируются из этих данных. Не меняй ссылки старых статей.',
  masters: 'Мастера: перенеси имя, специализацию, стаж, описание и портрет без домыслов. Имя используется для alt. Не меняй расписание, запись или метаданные всей главной под одного мастера.',
  reviews: 'Отзывы: сохрани точные имя, текст и оценку автора. Не придумывай рейтинг салона, разметку рейтинга и ссылки.',
  portfolio: 'Портфолио: используй точное имя файла с заданным номером и готовый кадр. Не добавляй миниатюры, подписи и отдельные страницы. Галерея создаёт alt автоматически.',
};

const decode = text => text.replace(/&(amp|quot|lt|gt|#39|#x27);/g, (_, key) =>
  ({ amp: '&', quot: '"', lt: '<', gt: '>', '#39': "'", '#x27': "'" })[key]);
const normalized = text => text.replace(/\s+/g, ' ').trim();

function verifyPage(html, route, sitemap) {
  const url = origin + route;
  const head = html.split('</head>')[0];
  const title = decode(head.match(/<title>([^<]+)<\/title>/)?.[1] || '');
  const meta = name => decode(head.match(new RegExp('<meta (?:name|property)="' + name + '" content="([^"]*)"'))?.[1] || '');
  if (!title.trim() || !meta('description').trim() || !meta('og:title') || !meta('og:description') ||
      !meta('og:image') || meta('og:url') !== url || !head.includes('<link rel="canonical" href="' + url + '"') ||
      /<meta name="robots"[^>]*noindex/i.test(head) || !sitemap.includes('<loc>' + url + '</loc>')) {
    throw Error('Проверьте SEO и sitemap для ' + route);
  }
  return { title, meta };
}

function checkArticle(html, article, route, seo) {
  const { title, meta } = seo;
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1] || '{}');
  if (title !== article.title + ' — NailsProfi' || meta('description') !== article.text ||
      meta('og:title') !== title || meta('og:description') !== article.text || meta('og:type') !== 'article' ||
      schema['@type'] !== 'BlogPosting' || schema.headline !== article.title ||
      schema.datePublished !== article.date.slice(0, 10) || schema.mainEntityOfPage !== origin + route) {
    throw Error('Метаданные статьи не совпадают с её содержанием.');
  }
}

// Check the built release, including paginated lists, before any push.
export async function verifyRelease(dist, plan) {
  if (!plan.plans.length) return;
  const read = path => readFile(join(dist, path), 'utf8');
  const robots = await read('robots.txt');
  const sitemap = await read('sitemap.xml');
  if (!/^User-agent:\s*\*\s*$/im.test(robots) || /^Disallow:\s*\//im.test(robots) ||
      !robots.includes('Sitemap: ' + origin + '/sitemap.xml')) throw Error('Проверьте правила robots.txt и адрес sitemap.');
  const pages = new Map();
  async function page(route) {
    if (!pages.has(route)) {
      const html = await read(route + 'index.html');
      pages.set(route, { html, seo: verifyPage(html, route, sitemap) });
    }
    return pages.get(route);
  }
  const articles = (plan.expected['website/src/data/blogArticles.json'] || [])
    .filter(a => a.slug && a.title && a.body.length).sort((a,b) => b.date.localeCompare(a.date));
  for (const part of plan.plans) {
    const { category, action, route, record, remove } = part;
    const { html, seo } = await page(route);
    if (category === 'articles') {
      if (action === 'delete') {
        if (sitemap.includes('<loc>' + origin + part.oldRoute + '</loc>')) throw Error('Удалённая статья осталась в sitemap.');
        continue;
      }
      checkArticle(html, record, route, seo);
      const slug = categories[record.category];
      if (!slug) throw Error('Неизвестная категория статьи.');
      const link = 'href="' + route + '"';
      for (const [prefix, list] of [['/blog/', articles], ['/blog/category/' + slug + '/', articles.filter(a => a.category === record.category)]]) {
        const index = list.findIndex(a => a.id === record.id);
        const n = Math.floor(index / 24) + 1;
        if (index < 0 || !(await page(prefix + (n > 1 ? 'page/' + n + '/' : ''))).html.includes(link)) throw Error('Статья не найдена в списке ' + prefix);
      }
      if (articles.slice(0, 4).some(a => a.id === record.id) && !(await page('/')).html.includes(link)) throw Error('Свежая статья не найдена на главной.');
    } else if (category === 'portfolio') {
      if (remove && html.includes('src="' + remove.slice('website/public'.length) + '"')) throw Error('Старая фотография осталась в галерее.');
      if (action !== 'delete') checkImage(html, part.images[0].path);
    } else if (action !== 'delete') {
      const text = normalized(decode(html.replace(/<[^>]+>/g, ' ')));
      const values = category === 'masters' ? [record.title, record.level, record.text, record.experience] : [record.name, record.text, record.rating];
      if (values.some(value => value && !text.includes(normalized(String(value))))) throw Error('Данные карточки не найдены на главной.');
      if (category === 'masters') checkImage(html, record.photo, record.title);
    }
  }
}

function checkImage(html, path, title) {
  const tag = html.match(/<img\b[^>]+>/g)?.find(t => t.includes('src="' + path + '"'));
  const alt = decode(tag?.match(/\balt="([^"]+)"/)?.[1] || '');
  if (!alt.trim() || (title && title !== alt)) throw Error('Не найдена фотография или её alt: ' + path);
}

const nouns = { masters: 'профиль мастера', articles: 'статью', reviews: 'отзыв', portfolio: 'фотографию работы' };
const verbs = { create: 'добавил', update: 'обновил', delete: 'удалил' };

export function publicationRows(plan, drafts, commit, time = new Date().toISOString()) {
  return plan.plans.map(part => {
    const { category, action, id, revision, materialId } = part;
    const draft = drafts.find(d => d.id === id && d.revision === revision);
    const value = part.record || draft.value || draft.base;
    const title = draft.title || value.title || value.name || materialId;
    const label = verbs[action] + ' ' + nouns[category];
    const actions = [label];
    const fields = category === 'masters'
      ? [['Имя', title], ['Специализация', value.level || '—'], ['Опыт', value.experience || '—']]
      : category === 'articles' ? [['Название', title], ['Категория', value.category]]
      : category === 'reviews' ? [['Имя', title], ['Оценка', String(value.rating)], ['Отзыв', value.text.slice(0, 100)]]
      : [['Работа', title], ['Раздел', 'Портфолио']];
    let target = materialId;
    if (action !== 'delete') {
      if (category === 'articles') {
        if (JSON.stringify(value.body) !== JSON.stringify(draft.base?.body)) actions.push('подготовил текст статьи');
        actions.push(value.title === draft.base?.title ? 'проверил SEO-заголовок' : 'сформировал SEO-заголовок',
          'проверил описание, Open Graph и BlogPosting', 'проверил ссылки в блоге и категории');
        if (part.images.length) actions.push('добавил фотографии в статью');
      } else if (category === 'masters') {
        if (value.text !== draft.base?.text) actions.push('обновил описание мастера');
        if (part.images.length) actions.push('обновил портрет');
        actions.push('проверил карточку и alt портрета на главной');
      } else if (category === 'reviews') {
        actions.push('проверил имя, оценку и текст на главной');
      } else {
        target = part.images[0].path.split('/').at(-1);
        actions.push('проверил фотографию и alt в галерее');
      }
    }
    if (category !== 'articles' || action === 'delete') actions.push('проверил метаданные страницы');
    actions.push('проверил canonical, sitemap.xml и robots.txt', 'опубликовал на VPS и проверил версию');
    return { id: commit + '-' + id, commit, time, category, action, materialId: target, title, label, fields, actions };
  });
}
