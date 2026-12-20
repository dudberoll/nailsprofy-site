import { execFile as execFileCallback } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const requireWebsite = createRequire(new URL('../../website/package.json', import.meta.url));
const ts = requireWebsite('typescript');

const execFile = promisify(execFileCallback);
const gitEnv = () => Object.fromEntries(Object.entries({ ...process.env, LC_ALL: 'C' }).filter(([key]) => !key.startsWith('GIT_')));
const portfolioFile = /^100(?:644|755) blob ([a-f0-9]+)\twebsite\/public\/images\/portfolio\/([^/]+\.(?:jpe?g|png|webp|avif))$/is;

function portfolioNumber(file) {
  const number = Number.parseInt(file, 10);
  return Number.isNaN(number) ? -Infinity : number;
}

function readLegacyArray(source, name, fields) {
  const frontmatter = /^---\s*\n([\s\S]*?)\n---(?:\s*\n|$)/.exec(source);
  if (!frontmatter) throw new Error('Не удалось прочитать данные опубликованного компонента.');
  const ast = ts.createSourceFile('published.ts', frontmatter[1], ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  if (ast.parseDiagnostics.length) throw new Error('Опубликованный компонент содержит ошибки.');
  const declarations = ast.statements.filter(ts.isVariableStatement).flatMap(statement => statement.declarationList.declarations).filter(declaration => ts.isIdentifier(declaration.name) && declaration.name.text === name);
  if (declarations.length !== 1 || !declarations[0].initializer || !ts.isArrayLiteralExpression(declarations[0].initializer)) throw new Error('Не удалось однозначно определить опубликованный список.');
  return declarations[0].initializer.elements.map(element => {
    if (!ts.isObjectLiteralExpression(element)) throw new Error('Неподдерживаемый формат опубликованной записи.');
    const item = {};
    for (const property of element.properties) {
      if (!ts.isPropertyAssignment(property) || !ts.isIdentifier(property.name) || !fields.includes(property.name.text) || !ts.isStringLiteral(property.initializer) || Object.hasOwn(item, property.name.text)) throw new Error('Неподдерживаемое поле опубликованной записи.');
      item[property.name.text] = property.initializer.text;
    }
    if (fields.some(field => !Object.hasOwn(item, field))) throw new Error('В опубликованной записи отсутствуют данные.');
    return item;
  });
}

// Read-only: never fetch, switch the checkout, or change the server.
export async function inspectPublishedBase(root, run = execFile, configRoot = root) {
  const options = { cwd: root, timeout: 15000, maxBuffer: 1024 * 1024, env: gitEnv() };
  const release = (await run('ssh', ['-F', join(configRoot, 'deploy/cloud-ru-ssh.conf'), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', '185.225.35.83', 'readlink -f /var/www/nailsprofi/current'], options)).stdout.trim();
  const match = /^\/var\/www\/nailsprofi\/releases\/(\d{14})-([0-9a-f]{12})$/.exec(release);
  if (!match) throw new Error('Не удалось определить активный релиз VPS.');
  const timestamp = match[1];
  const date = new Date(`${timestamp.slice(0, 4)}-${timestamp.slice(4, 6)}-${timestamp.slice(6, 8)}T${timestamp.slice(8, 10)}:${timestamp.slice(10, 12)}:${timestamp.slice(12, 14)}Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14) !== timestamp) throw new Error('Дата релиза VPS некорректна.');
  const resolved = (await run('git', ['rev-parse', '--verify', `${match[2]}^{commit}`], options)).stdout.trim();
  if (!/^[0-9a-f]{40}$/.test(resolved) || !resolved.startsWith(match[2])) throw new Error('Не удалось однозначно определить commit релиза.');
  const remote = (await run('git', ['ls-remote', '--exit-code', 'origin', 'refs/heads/main'], options)).stdout.trim();
  const remoteMatch = /^([0-9a-f]{40})\s+refs\/heads\/main$/.exec(remote);
  if (!remoteMatch) throw new Error('Не удалось определить текущий main в GitHub.');
  return { commit: resolved, releaseCreatedAt: date.toISOString(), checkedAt: new Date().toISOString(), main: remoteMatch[1], matchesMain: resolved === remoteMatch[1] };
}

const materialPaths = { masters: 'website/src/data/masters.json', articles: 'website/src/data/blogArticles.json', reviews: 'website/src/data/reviews.json' };

export async function reviewsUpdatedOn(root, commit, run = execFile) {
  if (!/^[0-9a-f]{40}$/.test(commit)) return undefined;
  try {
    const { stdout } = await run('git', ['log', '-1', '--format=%cs', commit, '--', materialPaths.reviews],
      { cwd: root, timeout: 5000, env: gitEnv() });
    const date = stdout.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))) return date;
  } catch {
    // Older checkouts may not have history for this file.
  }
}

// IDs in legacyCategories are valid only within this commit; never match them across bases automatically.
export async function readPublishedMaterials(root, commit, run = execFile) {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('Некорректный commit основы.');
  const options = { cwd: root, timeout: 15000, maxBuffer: 20 * 1024 * 1024, env: gitEnv() };
  const result = { legacyCategories: [] };
  for (const [category, path] of Object.entries(materialPaths)) {
    const listed = (await run('git', ['ls-tree', '--name-only', commit, '--', path], options)).stdout.trim();
    let data;
    if (listed === path) {
      data = JSON.parse((await run('git', ['show', `${commit}:${path}`], options)).stdout);
    } else if (!listed && category !== 'articles') {
      result.legacyCategories.push(category);
      const legacy = category === 'masters' ? 'website/src/components/playground/MatteCards.astro' : 'website/src/components/ReviewsSection.astro';
      const source = (await run('git', ['show', `${commit}:${legacy}`], options)).stdout;
      data = category === 'masters'
        ? readLegacyArray(source, 'masterCards', ['title', 'level', 'text', 'experience', 'photo']).map(item => {
            const photo = /^\/images\/masters\/([a-z0-9-]+)\.webp$/.exec(item.photo);
            if (!photo) throw new Error('Не удалось определить ID опубликованного мастера.');
            return { id: photo[1], ...item, visible: true };
          })
        : readLegacyArray(source, 'reviews', ['name', 'rating', 'text']).map((item, index) => ({ id: `site-review-${index + 1}`, ...item }));
    } else throw new Error(`Источник ${category} в опубликованной версии недоступен или имеет другой формат.`);
    if (!Array.isArray(data)) throw new Error(`Повреждены опубликованные данные: ${category}.`);
    const ids = new Set();
    for (const item of data) {
      if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.id !== 'string' || !item.id || ids.has(item.id)) throw new Error(`Неоднозначные идентификаторы опубликованных данных: ${category}.`);
      ids.add(item.id);
    }
    result[category] = data;
  }
  const tree = await run('git', ['ls-tree', '-z', commit, '--', 'website/public/images/portfolio/'], options);
  result.portfolio = tree.stdout.split('\0').flatMap(entry => {
    const match = portfolioFile.exec(entry);
    if (!match) return [];
    const [, sourceHash, id] = match;
    const number = /^\d+/.exec(id)?.[0];
    return [{ id, sourceHash, photo: `/images/portfolio/${id}`, title: number ? `Работа №${number}` : id }];
  }).sort((left, right) => portfolioNumber(right.id) - portfolioNumber(left.id) || left.id.localeCompare(right.id));
  return result;
}
