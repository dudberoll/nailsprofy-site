const photos = import.meta.glob('../../../website/public/images/portfolio/*', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const instaPhotos = Object.entries(photos).filter(([path]) => path.endsWith('.webp')).slice(0, 14).map(([, url]) => url);
