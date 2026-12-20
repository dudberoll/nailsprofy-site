export const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const photoAccept = photoTypes.join(',');
const maxMiB = 20;
export const maxPhotoBytes = maxMiB * 1024 * 1024;
export const photoSizeError = `Фото должно быть не больше ${maxMiB} МБ.`;

export function photoError(file) {
  if (!photoTypes.includes(file.type)) return 'Выберите фото в формате JPG, PNG или WebP.';
  if (!file.size) return 'Файл фотографии пуст.';
  return file.size > maxPhotoBytes ? photoSizeError : '';
}
