import { expect, test } from 'bun:test';
import { parseImageLine, serializeImage } from '../playground/src/components/ui/article-image.js';

test('article photos round-trip without treating other text or URLs as photos', () => {
  const src = 'data:image/png;base64,aGVsbG8=';
  expect(parseImageLine(serializeImage(src))).toBe(src);
  expect(parseImageLine('![Фото](https://example.com/image.png)')).toBeNull();
  expect(parseImageLine('Обычный абзац')).toBeNull();
});

test('desktop and mobile crops survive an article round-trip', async () => {
  const { parseImageSet } = await import('../playground/src/components/ui/article-image.js');
  const desktop = 'data:image/jpeg;base64,YQ==';
  const mobile = 'data:image/jpeg;base64,Yg==';
  expect(parseImageSet(serializeImage(desktop, mobile))).toEqual({ src: desktop, mobile });
  expect(parseImageSet(serializeImage(desktop))).toEqual({ src: desktop });
  expect(parseImageSet(`![Фото](${desktop} "https://example.com/image.jpg")`)).toBeNull();
});

test('original reference and separate crop settings survive saving', async () => {
  const { parseImageSet } = await import('../playground/src/components/ui/article-image.js');
  const desktop = 'data:image/jpeg;base64,YQ==';
  const mobile = 'data:image/jpeg;base64,Yg==';
  const originalId = 'c3766311-b370-4775-a64b-d8882b3ec888';
  const frames = { desktop: { x: .2, y: .8, zoom: 2 }, mobile: { x: .9, y: .1, zoom: 1.4 } };
  expect(parseImageSet(serializeImage(desktop, mobile, originalId, frames))).toEqual({ src: desktop, mobile, originalId, frames });
  const hash = 'a'.repeat(64);
  const local = `/__nailsprofi/drafts/photo/${hash}.jpeg`;
  expect(parseImageSet(serializeImage(local, mobile, hash, frames))).toEqual({ src: local, mobile, originalId: hash, frames });
});
