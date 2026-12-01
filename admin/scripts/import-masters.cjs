const fs = require('node:fs');
const path = require('node:path');
const { createStrapi, compileStrapi } = require('@strapi/strapi');

(async () => {
  const root = path.resolve(__dirname, '../..');
  const source = JSON.parse(fs.readFileSync(path.join(root, 'website/src/data/masters.json'), 'utf8'));
  const ids = new Set();
  for (const item of source) {
    if (typeof item.visible !== 'boolean' || !item.id || ids.has(item.id) || !/^\/images\/masters\/[a-z0-9-]+\.webp$/.test(item.photo)) throw new Error('Invalid or duplicate master: ' + item.id);
    ids.add(item.id);
    if (!fs.existsSync(path.join(root, 'website/public', item.photo))) throw new Error('Missing photo: ' + item.photo);
  }
  const strapi = await createStrapi(await compileStrapi()).load();
  try {
    for (const [order, item] of source.entries()) {
      const existing = await strapi.documents('api::master.master').findMany({ filters: { stableId: item.id }, status: 'draft' });
      if (existing.length) { console.log('Preserved:', item.id); continue; }
      const filepath = path.join(root, 'website/public', item.photo);
      const [photo] = await strapi.plugin('upload').service('upload').upload({ data: {}, files: { filepath, originalFilename: path.basename(filepath), mimetype: 'image/webp', size: fs.statSync(filepath).size } });
      await strapi.documents('api::master.master').create({ data: { stableId: item.id, title: item.title, level: item.level, text: item.text, experience: item.experience, photo: photo.id, order, baseOrder: order, visible: item.visible, baseSnapshot: item } });
      console.log('Imported:', item.id);
    }
  } finally { await strapi.destroy(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
