import { expect, test } from 'bun:test';
import { parseImageLine, serializeImage } from '../playground/src/components/ui/article-image.js';

test('article photos round-trip without treating other text or URLs as photos', () => {
  const src = 'data:image/png;base64,aGVsbG8=';
  expect(parseImageLine(serializeImage(src))).toBe(src);
  expect(parseImageLine('![Фото](https://example.com/image.png)')).toBeNull();
  expect(parseImageLine('Обычный абзац')).toBeNull();
});
