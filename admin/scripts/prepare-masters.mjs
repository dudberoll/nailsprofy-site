import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [selectionFile, destination] = process.argv.slice(2);
const fail = message => { throw new Error(message); };
try {
  if (!selectionFile || !destination || !process.env.STRAPI_TOKEN) fail('Укажите файл выбора, новую папку результата и STRAPI_TOKEN.');
  const output = resolve(destination);
  if (existsSync(output) || (realpathSync(dirname(output)) + '/').startsWith(root + '/')) fail('Результат должен быть новой папкой вне проекта.');
  const selection = JSON.parse(readFileSync(selectionFile, 'utf8'));
  if (!Array.isArray(selection) || !selection.length || selection.some(x => !x || !/^[a-z0-9-]+$/.test(x.id) || !['show', 'hide'].includes(x.action)) || new Set(selection.map(x => x.id)).size !== selection.length) fail('Выбор: непустой массив уникальных {id, action: show|hide}.');
  const baseline = JSON.parse(readFileSync(join(root, 'website/src/data/masters.json'), 'utf8'));
  if (!Array.isArray(baseline) || baseline.some(x => typeof x.visible !== 'boolean') || new Set(baseline.map(x => x.id)).size !== baseline.length) fail('Некорректный список сайта.');
  const headers = { Authorization: `Bearer ${process.env.STRAPI_TOKEN}` };
  const api = 'http://127.0.0.1:1337';
  const candidates = [...baseline];
  const photos = [];
  for (const item of selection) {
    const query = new URLSearchParams({ 'filters[stableId][$eq]': item.id, status: 'draft', populate: 'photo', 'pagination[pageSize]': '2' });
    const response = await fetch(`${api}/api/masters?${query}`, { headers, redirect: 'error' });
    if (!response.ok) fail(`CMS: ${response.status} для ${item.id}`);
    const result = await response.json();
    if (!Array.isArray(result.data) || result.data.length !== 1 || result.meta?.pagination?.total !== 1) fail(`Неполный или неоднозначный ответ CMS: ${item.id}`);
    const draft = result.data[0], currentIndex = candidates.findIndex(x => x.id === item.id);
    const current = currentIndex < 0 ? null : candidates[currentIndex];
    const fields = ['id', 'title', 'level', 'text', 'experience', 'photo', 'visible'];
    if (!current || !draft.baseSnapshot || fields.some(key => draft.baseSnapshot[key] !== current[key]) || draft.baseOrder !== baseline.findIndex(x => x.id === item.id)) fail(`Конфликт исходной версии или порядка ${item.id}; сравните данные вручную.`);
    if (draft.visible !== (item.action === 'show')) fail(`Выбор ${item.id} не совпадает с видимостью в CMS.`);
    if (item.action === 'hide') {
      if (!current) fail(`Нельзя скрыть отсутствующую запись ${item.id}.`);
      candidates[currentIndex] = { ...current, visible: false };
      continue;
    }
    if (![draft.title, draft.level, draft.text].every(v => typeof v === 'string' && v.trim()) || !(draft.experience === null || typeof draft.experience === 'string') || !draft.photo?.url || !/^\/uploads\/[a-zA-Z0-9_.-]+$/.test(draft.photo.url)) fail(`Некорректные поля или фото ${item.id}.`);
    const photoResponse = await fetch(api + draft.photo.url, { redirect: 'error' });
    if (!photoResponse.ok) fail(`Фото ${item.id} недоступно.`);
    const bytes = Buffer.from(await photoResponse.arrayBuffer());
    if (bytes.length > 20 * 1024 * 1024) fail(`Фото ${item.id} больше 20 МБ.`);
    const optimized = await sharp(bytes, { limitInputPixels: 40000000 }).rotate().resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const hash = createHash('sha256').update(optimized).digest('hex');
    const photo = `/images/masters/${item.id}-${hash.slice(0, 16)}.webp`;
    photos.push({ path: photo, bytes: optimized, sha256: hash });
    const record = { id: item.id, title: draft.title, level: draft.level, text: draft.text, experience: draft.experience, photo, visible: true };
    if (currentIndex < 0) candidates.push(record); else candidates[currentIndex] = record;
  }
  mkdirSync(output, { recursive: false });
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const archive = join(output, 'website.tar');
  execFileSync('git', ['archive', '--format=tar', `--output=${archive}`, commit, 'website'], { cwd: root });
  execFileSync('tar', ['-xf', archive, '-C', output]);
  rmSync(archive);
  const template = 'website/src/components/playground/MatteCards.astro';
  copyFileSync(join(root, template), join(output, template));
  symlinkSync(realpathSync(join(root, 'node_modules')), join(output, 'node_modules'), 'dir');
  writeFileSync(join(output, 'website/src/data/masters.json'), JSON.stringify(candidates, null, 2) + '\n');
  for (const photo of photos) { const target = join(output, 'website/public', photo.path); mkdirSync(dirname(target), { recursive: true }); if (existsSync(target)) { if (!readFileSync(target).equals(photo.bytes)) fail(`Файл уже существует: ${photo.path}`); } else writeFileSync(target, photo.bytes); }
  const data = readFileSync(join(output, 'website/src/data/masters.json'));
  writeFileSync(join(output, 'manifest.json'), JSON.stringify({ mode: 'local-pilot-only', commit, selection, files: [{ path: 'website/src/data/masters.json', sha256: createHash('sha256').update(data).digest('hex') }, { path: template, sha256: createHash('sha256').update(readFileSync(join(output, template))).digest('hex') }, ...photos.map(x => ({ path: `website/public${x.path}`, sha256: x.sha256 }))] }, null, 2) + '\n');
  console.log(`Подготовлено: ${output}\nПроверьте manifest.json и запустите preview-masters.mjs.`);
} catch (error) { console.error(error.message); process.exitCode = 1; }
