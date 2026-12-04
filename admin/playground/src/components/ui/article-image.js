const imageLine = /^!\[Фото\]\((data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+)\)$/;
export function parseImageLine(line) { return typeof line === 'string' ? line.match(imageLine)?.[1] || null : null; }
export function serializeImage(src) { return `![Фото](${src})`; }
