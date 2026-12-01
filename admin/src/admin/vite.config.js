module.exports = (config) => ({
  ...config,
  // Local Strapi copies can share node_modules, but each server needs its own Vite cache.
  cacheDir: '.cache/vite',
});
