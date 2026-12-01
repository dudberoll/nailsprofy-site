const { spawn } = require('node:child_process');
const { dirname, resolve } = require('node:path');

const adminRoot = resolve(__dirname, '..');
const siteRoot = resolve(adminRoot, '../website');
const astroPackage = require.resolve('astro/package.json', { paths: [siteRoot] });
const astro = resolve(dirname(astroPackage), require(astroPackage).bin.astro);
const strapi = resolve(adminRoot, 'node_modules/.bin/strapi');
const requestedPort = Number(process.env.STRAPI_ADMIN_NAILS_PREVIEW_PORT);
const previewPort = Number.isInteger(requestedPort) && requestedPort > 0 && requestedPort <= 65535
  ? String(requestedPort)
  : '4322';
const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill('SIGTERM');
}

function start(script, args, cwd, env = process.env) {
  const child = spawn(process.execPath, [script, ...args], { cwd, env, stdio: 'inherit' });
  children.push(child);
  child.on('exit', (code) => stop(code ?? 1));
  child.on('error', (error) => {
    console.error(error.message);
    stop(1);
  });
}

process.once('SIGINT', () => stop(0));
process.once('SIGTERM', () => stop(0));
start(astro, ['dev', '--host', '127.0.0.1', '--port', previewPort, '--strictPort'], siteRoot, {
  ...process.env,
  NAILS_ADMIN_PREVIEW: '1',
  NAILS_PREVIEW_ADMIN_PORT: process.env.PORT ?? '1337',
});
start(strapi, ['develop'], adminRoot, { ...process.env, STRAPI_ADMIN_NAILS_PREVIEW_PORT: previewPort });
