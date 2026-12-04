import { test, expect } from 'bun:test';
import articles from '../../website/src/data/blogArticles.json';
import { parseArticleBody, serializeArticleBody } from '../playground/src/components/ui/article-body.js';

test('all imported article bodies survive opening and saving unchanged', () => {
  for (const article of articles) {
    expect(serializeArticleBody(parseArticleBody(article.body))).toEqual(article.body);
  }
});

test('edited headings, lists and inline formatting survive another edit', () => {
  const blocks = [
    { type: 'heading-two', children: [{ text: 'Заголовок' }] },
    { type: 'bulleted-list', children: [{ type: 'list-item', children: [{ text: 'жирный', bold: true }, { text: ' текст' }] }] },
    { type: 'paragraph', children: [{ text: 'Подчёркивание _ и звёздочка *' }] },
  ];
  const saved = serializeArticleBody(blocks);
  expect(saved).toEqual(['## Заголовок', '- **жирный** текст', 'Подчёркивание \\_ и звёздочка \\*']);
  expect(serializeArticleBody(parseArticleBody(saved))).toEqual(saved);
});

test('literal backslashes survive editing and marked whitespace remains plain', () => {
  const blocks = parseArticleBody(['Путь C:\\temp и \\*звёздочка\\*']);
  expect(blocks[0].children[0].text).toBe('Путь C:\\temp и *звёздочка*');
  blocks[0].children.push({ text: '   ', bold: true });
  const saved = serializeArticleBody(blocks);
  expect(saved).toEqual(['Путь C:\\\\temp и \\*звёздочка\\*   ']);
  expect(parseArticleBody(saved)[0].children.map(child => child.text).join('')).toBe('Путь C:\\temp и *звёздочка*   ');
});

test('paragraphs beginning with block markers stay paragraphs after editing', () => {
  for (const text of ['## текст', '### текст', '- текст']) {
    const saved = serializeArticleBody([{ type: 'paragraph', children: [{ text }] }]);
    const [block] = parseArticleBody(saved);
    expect(block.type).toBe('paragraph');
    expect(block.children[0].text).toBe(text);
  }
});
