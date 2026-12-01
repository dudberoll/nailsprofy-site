const fs = require('node:fs');
const path = require('node:path');
const { createStrapi, compileStrapi } = require('@strapi/strapi');

(async () => {
  const source = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../website/src/data/reviews.json'), 'utf8'));
  if (source.length !== 51 || new Set(source.map(item => item.id)).size !== source.length || source.some(item => !item.id || !item.name || !item.text || !Number.isFinite(Number(item.rating)) || Number(item.rating) < 1 || Number(item.rating) > 5)) throw new Error('Invalid reviews source');
  const strapi = await createStrapi(await compileStrapi()).load();
  try {
    for (const item of source) {
      const stableId = item.id;
      const existing = await strapi.documents('api::review.review').findMany({ filters: { stableId }, status: 'draft' });
      if (existing.length) { console.log('Preserved:', stableId); continue; }
      await strapi.documents('api::review.review').create({ data: { stableId, name: item.name, text: item.text, rating: Number(item.rating) } });
      console.log('Imported:', stableId);
    }
  } finally { await strapi.destroy(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
