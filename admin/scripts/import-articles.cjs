const fs = require('node:fs');
const path = require('node:path');
const { createStrapi, compileStrapi } = require('@strapi/strapi');

(async () => {
  const source = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../website/src/data/blogArticles.json'), 'utf8'));
  const ids = new Set(); const slugs = new Set();
  for (const item of source) {
    if (!item.id || !item.slug || ids.has(item.id) || slugs.has(item.slug) || !Array.isArray(item.body) || !item.body.every(x => typeof x === 'string')) throw new Error('Invalid or duplicate article: ' + item.id);
    ids.add(item.id); slugs.add(item.slug);
  }
  const strapi = await createStrapi(await compileStrapi()).load();
  try {
    for (const item of source) {
      const existing = await strapi.documents('api::article.article').findMany({ filters: { $or: [{ stableId: item.id }, { slug: item.slug }] }, status: 'draft' });
      if (existing.length) {
        if (existing.length !== 1 || existing[0].stableId !== item.id || existing[0].slug !== item.slug) throw new Error('Article identity conflict: ' + item.id);
        if (!existing[0].searchTitle) await strapi.documents('api::article.article').update({ documentId: existing[0].documentId, data: { searchTitle: existing[0].title.toLowerCase() } });
        continue;
      }
      await strapi.documents('api::article.article').create({ data: { stableId: item.id, slug: item.slug, title: item.title, searchTitle: item.title.toLowerCase(), text: item.text, category: item.category, body: item.body, originalDate: item.date, source: item } });
    }
    console.log('Checked', source.length, 'articles');
  } finally { await strapi.destroy(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
