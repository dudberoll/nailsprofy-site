import { maxPhotoBytes, photoSizeError } from './photo-policy.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { constants } from 'node:fs';
import { link, mkdir, open, realpath, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { createDraftStore } from './draft-store.mjs';

const requireWebsite = createRequire(new URL('../../website/package.json', import.meta.url));
const digest = data => createHash('sha256').update(data).digest('hex');

export async function createDraftMedia(directory, repositoryRoot) {
  const store = await createDraftStore(directory, repositoryRoot);
  const media = join(store.path, 'media');
  await mkdir(media, { mode: 0o700 }).catch(error => { if (error.code !== 'EEXIST') throw error; });
  if (await realpath(media) !== media) throw Error('Каталог фотографий не должен быть ссылкой.');
  const directoryInfo = await stat(media);
  if (!directoryInfo.isDirectory() || (directoryInfo.mode & 0o077)) throw Error('Каталог фотографий должен быть доступен только владельцу.');
  async function get(hash) {
    if (!/^[0-9a-f]{64}$/.test(hash)) throw Error('Некорректный идентификатор фотографии.');
    if (await realpath(media) !== media) throw Error('Каталог фотографий изменился.');
    const file = await open(join(media, hash), constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const info = await file.stat();
      if (!info.isFile() || info.size === 0 || info.size > maxPhotoBytes) throw Error('Фотография повреждена.');
      const bytes = await file.readFile();
      if (digest(bytes) !== hash) throw Error('Фотография повреждена.');
      return bytes;
    } finally { await file.close(); }
  }
  async function put(bytes) {
    await createDraftStore(directory, repositoryRoot);
    if (await realpath(media) !== media) throw Error('Каталог фотографий изменился.');
    if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > maxPhotoBytes) throw Error(photoSizeError);
    let sharp;
    try { sharp = requireWebsite('sharp'); } catch { throw Error('Для проверки фотографий установите зависимости сайта.'); }
    const image = sharp(bytes, { failOn: 'error', limitInputPixels: 40000000 });
    const metadata = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format) || !metadata.width || !metadata.height || (metadata.pages || 1) !== 1) throw Error('Выберите неподвижную фотографию JPG, PNG или WebP.');
    await image.clone().resize({ width: 1, height: 1 }).raw().toBuffer();
    const hash = digest(bytes); const temporary = join(media, `.write-${randomUUID()}`); let file;
    try {
      file = await open(temporary, 'wx', 0o600); await file.writeFile(bytes); await file.sync(); await file.close(); file = null;
      try { await link(temporary, join(media, hash)); } catch (error) { if (error.code !== 'EEXIST') throw error; await get(hash); }
      const dir = await open(media, 'r'); try { await dir.sync(); } finally { await dir.close(); }
    } finally { if (file) await file.close(); await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; }); }
    return { hash, size: bytes.length, type: `image/${metadata.format === 'jpeg' ? 'jpeg' : metadata.format}` };
  }
  return { put, get };
}
