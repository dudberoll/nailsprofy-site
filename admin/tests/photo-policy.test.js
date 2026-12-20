import { expect, test } from 'bun:test';
import { photoError, maxPhotoBytes, photoTypes } from '../playground/photo-policy.mjs';

test('редакторы принимают поддерживаемые фотографии до лимита хранилища включительно', () => {
  for (const type of photoTypes) {
    expect(photoError({ type, size: maxPhotoBytes })).toBe('');
    expect(photoError({ type, size: maxPhotoBytes + 1 })).toBeTruthy();
    expect(photoError({ type, size: 0 })).toBeTruthy();
  }
  expect(photoError({ type: 'text/plain', size: 100 })).toBeTruthy();
});
