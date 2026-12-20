import { parseImageSet, serializeImage } from './components/ui/article-image';
import { readOriginal } from './photo-originals';
import type { Category, Media } from './drafts';

const imageData = /data:image\/[a-z+]+;base64,[A-Za-z0-9+/]+={0,2}/g;
const photoPath = /^\/__nailsprofi\/drafts\/photo\/([a-f0-9]{64})\.(?:jpeg|png|webp)$/;
const hashPattern = /^[a-f0-9]{64}$/;

export function draftPhotoUrl(item: Media) {
  return `/__nailsprofi/drafts/photo/${item.hash}.${item.type.split('/')[1]}`;
}

export function sameContent(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const a = left as Record<string, unknown>;
  const b = right as Record<string, unknown>;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && sameContent(a[key], b[key]));
}

export async function packDraftContent(category: Category, input: any, available: Media[], upload: (file: Blob) => Promise<Media>) {
  const value = { ...input };
  const media = new Map<string, Media>();
  const remember = (item: Media) => { media.set(item.hash, item); return item; };
  const lookup = (hash: string) => {
    const item = available.find(item => item.hash === hash) || media.get(hash);
    if (!item) throw new Error('Вложение черновика не найдено.');
    return remember(item);
  };
  async function original(id: string) {
    if (hashPattern.test(id)) return lookup(id);
    const blob = await readOriginal(id);
    if (!blob) throw new Error('Исходная фотография осталась в другом браузере или на другом адресе админки.');
    return remember(await upload(blob));
  }
  async function photo(src: string) {
    const saved = photoPath.exec(src);
    if (saved) { lookup(saved[1]); return src; }
    if (!src.startsWith('data:image/')) return src;
    const item = remember(await upload(await (await fetch(src)).blob()));
    return draftPhotoUrl(item);
  }
  if (category === 'masters') {
    if (value.originalId) {
      const item = await original(value.originalId);
      value.originalHash = item.hash;
      value.originalType = item.type;
      delete value.originalId;
    }
    if (value.originalHash) lookup(value.originalHash);
  }
  if ((category === 'masters' || category === 'portfolio') && typeof value.photo === 'string') value.photo = await photo(value.photo);
  if (category === 'articles') {
    value.body = [];
    for (const line of input.body) {
      const image = parseImageSet(line);
      if (image) {
        const id = image.originalId ? (await original(image.originalId)).hash : undefined;
        value.body.push(serializeImage(await photo(image.src), image.mobile ? await photo(image.mobile) : undefined, id, image.frames));
      } else {
        let next = line;
        for (const [src] of line.matchAll(imageData)) next = next.replace(src, await photo(src));
        value.body.push(next);
      }
    }
  }
  return { value, media: [...media.values()] };
}
