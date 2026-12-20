const data = 'data:image\\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+';
const photo = `(?:${data}|/__nailsprofi/drafts/photo/[a-f0-9]{64}\\.(?:jpeg|png|webp))`;
const imageLine = new RegExp(`^!\\[Фото\\]\\((${photo})(?: "(${photo})")?(?: "([A-Za-z0-9+/=]+)")?\\)$`);
function readMetadata(encoded) {
  if (!encoded) return {};
  try {
    const value = JSON.parse(atob(encoded));
    const valid = frame => frame && ['x', 'y', 'zoom'].every(key => Number.isFinite(frame[key])) && frame.x >= 0 && frame.x <= 1 && frame.y >= 0 && frame.y <= 1 && frame.zoom >= 1 && frame.zoom <= 3;
    if (typeof value.originalId !== 'string' || !/^(?:[0-9a-f-]{36}|[0-9a-f]{64})$/i.test(value.originalId) || !valid(value.frames?.desktop) || !valid(value.frames?.mobile)) return {};
    return { originalId: value.originalId, frames: value.frames };
  } catch { return {}; }
}
export function parseImageSet(line) {
  const match = typeof line === 'string' ? line.match(imageLine) : null;
  return match ? { src: match[1], ...(match[2] ? { mobile: match[2] } : {}), ...readMetadata(match[3]) } : null;
}
export function parseImageLine(line) { return parseImageSet(line)?.src || null; }
export function serializeImage(src, mobile, originalId, frames) {
  const metadata = originalId && frames ? ` "${btoa(JSON.stringify({ originalId, frames }))}"` : '';
  return `![Фото](${src}${mobile ? ` "${mobile}"` : ''}${metadata})`;
}
