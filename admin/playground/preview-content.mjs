import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { parseImageSet } from './src/components/ui/article-image.js';

export const previewDataFiles = {
  articles: 'website/src/data/blogArticles.json',
  masters: 'website/src/data/masters.json',
  reviews: 'website/src/data/reviews.json',
};
const imagePath = /^\/__nailsprofi\/drafts\/photo\/([a-f0-9]{64})\.(jpeg|png|webp)$/;
const routeSlug = /^[a-z0-9-]+$/;

export function planPortfolioPreview(draft, current) {
  const { action, materialId, base, value } = draft;
  const original = current.find(item => item.id === materialId) || null;
  if (!isDeepStrictEqual(original, base) || (value && value.id !== materialId)) {
    throw Error('Исходная работа в локальной версии изменилась. Сначала сверьте черновик.');
  }
  if (!['create', 'update', 'delete'].includes(action) || (action === 'create' ? original || !value : !original) ||
      (action === 'delete' ? value !== null : !value)) throw Error('Некорректный черновик портфолио.');
  const remove = original ? `website/public${original.photo}` : null;
  if (action === 'delete') return { route: '/portfolio/', images: [], remove };
  if (original && value.photo === original.photo) throw Error('Название работы сохраняется только в админке. Для публикации портфолио выберите добавление, замену или удаление фотографии.');
  const [, hash, ext] = imagePath.exec(value.photo || '') || [];
  const media = draft.media.find(item => item.hash === hash && item.type === `image/${ext}`);
  if (!media) throw Error('Выберите работу с новой фотографией для публикации.');
  const numbers = current.map(item => Number.parseInt(item.id, 10)).filter(Number.isSafeInteger);
  const number = action === 'create' ? Math.max(0, ...numbers) + 1 : Number.parseInt(original.id, 10);
  const prefix = Number.isSafeInteger(number) ? `${number}_` : '';
  const path = `/images/portfolio/${prefix}draft-${hash}.${ext}`;
  if (current.some(item => item.photo === path)) throw Error('Фотография с таким именем уже существует.');
  return { route: '/portfolio/', images: [{ ...media, path }], remove };
}

export function planPreview(draft, current) {
  const { category, materialId, action, base, value } = draft;
  const dataFile = previewDataFiles[category];
  if (!dataFile || !['create', 'update', 'delete'].includes(action) || (action === 'delete' ? value !== null : !value)) throw Error('Некорректный черновик материала.');
  const index = current.findIndex(item => item.id === materialId);
  if (!isDeepStrictEqual(index < 0 ? null : current[index], base) || (value && value.id !== materialId) || (action === 'create' ? index >= 0 : index < 0)) {
    throw Error('Исходный материал в локальной версии изменился. Сначала сверьте черновик.');
  }
  if (action === 'delete') {
    const expected = current.filter(item => item.id !== materialId);
    return { dataFile, record: null, oldRoute: category === 'articles' ? '/blog/' + base.slug + '/' : undefined, route: category === 'articles' ? '/blog/' : '/', images: [], expected };
  }
  if (category !== 'reviews' && (typeof value.title !== 'string' || !value.title.trim())) throw Error('В черновике не указано название материала.');

  const images = new Map();
  function stagePhoto(src) {
    const [, hash, ext] = imagePath.exec(src) || [];
    const media = draft.media.find(item => item.hash === hash && item.type === `image/${ext}`);
    if (!media) throw Error('В черновике отсутствует подготовленный кадр фотографии.');
    const path = `/images/${category === 'articles' ? 'blog' : 'masters'}/draft-${hash}.${ext}`;
    images.set(path, { ...media, path });
    return path;
  }

  let record;
  let route = '/';
  if (category === 'articles') {
    const { slug, url, wp_id, body, date } = value;
    route = `/blog/${slug}/`;
    if ((!base && wp_id >= 0) || typeof slug !== 'string' || !routeSlug.test(slug) || url !== (base ? base.url : route) || !Number.isSafeInteger(wp_id) ||
      (base && (slug !== base.slug || wp_id !== base.wp_id)) ||
      current.some((item, i) => i !== index && (item.slug === slug || item.url === url || item.wp_id === wp_id))) {
      throw Error('Адрес или идентификатор статьи конфликтует с локальной версией сайта.');
    }
    if (!Array.isArray(body) || body.some(line => typeof line !== 'string') ||
        typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(date) || !Number.isFinite(Date.parse(date.replace(' ', 'T')))) {
      throw Error('Проверьте текст и дату статьи.');
    }
    const lines = body.map(line => {
      const photo = parseImageSet(line);
      if (photo) {
        const desktop = stagePhoto(photo.src);
        const mobile = photo.mobile ? ' ' + stagePhoto(photo.mobile) : '';
        return `![Фото](${desktop}${mobile})`;
      }
      if (/\/__nailsprofi\/drafts\/photo\/|data:image\//.test(line)) throw Error('Фотография в статье сохранена в неподдерживаемом формате.');
      return line;
    });
    const text = body.filter(line => !parseImageSet(line)).join(' ').trim();
    if (!text) throw Error('Добавьте текст статьи.');
    const plain = text.replace(/(?:^|\s)(?:#{2,3}|-)\s+/g, ' ').replace(/\s+/g, ' ').trim();
    const changed = !isDeepStrictEqual(base?.body, value.body);
    const description = !value.text?.trim() || (changed && value.text === base?.text)
      ? Array.from(plain).slice(0, 200).join('').trim() : value.text.trim();
    const readingTime = changed || !value.readingTime ? `${Math.ceil(plain.split(/\s+/).length / 200)} мин.` : value.readingTime;
    record = { ...base, ...value, text: description, body: lines, readingTime, tips: value.tips ?? [] };
  } else if (category === 'masters') {
    if (value.visible !== true) throw Error('Скрытого мастера нельзя опубликовать.');
    const { originalHash, originalType, originalId, originalSource, crop, ...fields } = value;
    record = { ...base, ...fields, photo: imagePath.test(value.photo) ? stagePhoto(value.photo) : value.photo };
    if (typeof record.photo !== 'string' || !record.photo.startsWith('/images/masters/')) throw Error('Проверьте фотографию мастера.');
  } else {
    if (typeof value.name !== 'string' || !value.name.trim() || typeof value.text !== 'string' || !value.text.trim() || ![1, 2, 3, 4, 5].includes(Number(value.rating))) throw Error('Проверьте имя, текст и оценку отзыва.');
    record = { ...base, ...value };
  }
  const expected = [...current];
  if (index < 0) expected.push(record);
  else expected[index] = record;
  return { dataFile, record, route, images: [...images.values()], expected };
}

export function matchesPhoto(bytes, photo) {
  return bytes.length === photo.size && createHash('sha256').update(bytes).digest('hex') === photo.hash;
}

// Apply the article renderer only in the isolated build copy.
export function articlePhotoRenderer(source) {
  if (source.includes('if (block.type === "image") return (') && source.includes('blocks.push({ type: "image",')) return source;
  const changes = [
    ['| { type: "list"; items: string[] };', '| { type: "list"; items: string[] }\n\t| { type: "image"; src: string; mobile?: string };'],
    ['if (!item) return blocks;', String.raw`if (!item) return blocks;
	const image = /^!\[Фото\]\((\/images\/blog\/draft-[a-f0-9]{64}\.(?:jpeg|png|webp))(?: (\/images\/blog\/draft-[a-f0-9]{64}\.(?:jpeg|png|webp)))?\)$/.exec(item);
	if (image) {
		blocks.push({ type: "image", src: image[1], mobile: image[2] });
		return blocks;
	}`],
    ['if (block.type === "list") return', `if (block.type === "image") return (
						<picture>
							{block.mobile && <source media="(max-width: 700px)" srcset={block.mobile} />}
							<img src={block.src} alt="Фото в статье" loading="lazy" decoding="async" />
						</picture>
					);
					if (block.type === "list") return`],
    ['\t.article-content p {', '\t.article-content img { display: block; width: 100%; height: auto; border-radius: 0.9rem; }\n\t.article-content p {'],
  ];
  for (const [anchor, replacement] of changes) {
    if (source.indexOf(anchor) < 0 || source.indexOf(anchor) !== source.lastIndexOf(anchor)) {
      throw Error('Шаблон статьи изменился. Не удалось подключить фотографии к статье.');
    }
    source = source.replace(anchor, () => replacement);
  }
  return source;
}
