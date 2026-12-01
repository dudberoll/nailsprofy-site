import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
const dir = resolve(process.argv[2] || '');
try {
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  if (manifest.mode !== 'local-pilot-only' || !Array.isArray(manifest.files) || !manifest.files.length) throw Error('Неверный манифест');
  for (const file of manifest.files) {
    if (!/^website\/(src\/data\/masters\.json|src\/components\/playground\/MatteCards\.astro|public\/images\/masters\/[a-z0-9-]+\.webp)$/.test(file.path)) throw Error('Недопустимый путь');
    const path = join(dir, file.path);
    if (!existsSync(path) || createHash('sha256').update(readFileSync(path)).digest('hex') !== file.sha256) throw Error(`Файл изменён: ${file.path}`);
  }
  const child = spawn('bun', ['run', 'dev', '--host', '127.0.0.1'], { cwd: join(dir, 'website'), stdio: 'inherit' });
  child.on('exit', code => { process.exitCode = code ?? 1; });
} catch (error) { console.error(error.message); process.exitCode = 1; }
