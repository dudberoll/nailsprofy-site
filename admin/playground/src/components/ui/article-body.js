const INLINE_MARKERS = ['**', '_', '*'];

function isBoundaryCharacter(character) {
  return !character || /\s/u.test(character) || /[\p{P}\p{S}]/u.test(character);
}

function canOpenMarker(value, index, marker) {
  const before = value[index - 1];
  const after = value[index + marker.length];
  if (!after || /\s/u.test(after)) return false;
  return marker !== '_' || isBoundaryCharacter(before);
}

function canCloseMarker(value, index, marker) {
  const before = value[index - 1];
  const after = value[index + marker.length];
  if (!before || /\s/u.test(before)) return false;
  return marker !== '_' || isBoundaryCharacter(after);
}

function findClosingMarker(value, marker, start) {
  for (let index = start; index <= value.length - marker.length; index += 1) {
    if (value[index] === '\\') { index += 1; continue; }
    if (value.startsWith(marker, index) && canCloseMarker(value, index, marker)) return index;
  }
  return -1;
}

function signature(children) {
  return JSON.stringify(children.map(({ text, bold, italic }) => [text, Boolean(bold), Boolean(italic)]));
}

function sourcedBlock(type, sourceText, children) {
  return { type, children, sourceText, sourceType: type, sourceSignature: signature(children) };
}

function parseInline(value, marks = {}) {
  const nodes = [];
  let text = '';
  const flush = () => {
    if (text) nodes.push({ text, ...marks });
    text = '';
  };

  for (let index = 0; index < value.length;) {
    if (value[index] === '\\' && /[\\*_#-]/.test(value[index + 1] ?? '')) {
      text += value[index + 1];
      index += 2;
      continue;
    }

    const marker = INLINE_MARKERS.find(candidate => value.startsWith(candidate, index));
    if (marker && canOpenMarker(value, index, marker)) {
      const end = findClosingMarker(value, marker, index + marker.length);
      if (end > index + marker.length) {
        flush();
        const mark = marker === '**' ? 'bold' : 'italic';
        nodes.push(...parseInline(value.slice(index + marker.length, end), { ...marks, [mark]: true }));
        index = end + marker.length;
        continue;
      }
    }

    text += value[index];
    index += 1;
  }

  flush();
  return nodes.length ? nodes : [{ text: '', ...marks }];
}

function parseBlock(value) {
  if (value.startsWith('### ')) return sourcedBlock('heading-three', value, parseInline(value.slice(4)));
  if (value.startsWith('## ')) return sourcedBlock('heading-two', value, parseInline(value.slice(3)));
  return sourcedBlock('paragraph', value, parseInline(value));
}

export function parseArticleBody(body) {
  const blocks = [];
  let listItems = [];
  const finishList = () => {
    if (listItems.length) blocks.push({ type: 'bulleted-list', children: listItems });
    listItems = [];
  };

  for (const raw of Array.isArray(body) ? body : []) {
    const line = typeof raw === 'string' ? raw : String(raw ?? '');
    if (line.startsWith('- ')) {
      listItems.push(sourcedBlock('list-item', line, parseInline(line.slice(2))));
    } else {
      finishList();
      blocks.push(parseBlock(line));
    }
  }

  finishList();
  return blocks.length ? blocks : [{ type: 'paragraph', children: [{ text: '' }] }];
}

function escapeInlineText(value) {
  return value.replace(/[\\*_]/g, character => `\\${character}`);
}

function markedText(text, bold, italic) {
  const escaped = escapeInlineText(text);
  if (bold && italic) return `**_${escaped}_**`;
  if (bold) return `**${escaped}**`;
  if (italic) return `*${escaped}*`;
  return escaped;
}

function serializeInline(children) {
  return children.map((child) => {
    const text = typeof child.text === 'string' ? child.text : '';
    if (!child.bold && !child.italic) return escapeInlineText(text);
    const leading = text.match(/^\s+/u)?.[0] ?? '';
    if (leading.length === text.length) return escapeInlineText(text);
    const trailing = text.slice(leading.length).match(/\s+$/u)?.[0] ?? '';
    const end = trailing ? text.length - trailing.length : text.length;
    return `${escapeInlineText(leading)}${markedText(text.slice(leading.length, end), child.bold, child.italic)}${escapeInlineText(trailing)}`;
  }).join('');
}

function serializeBlock(block, prefix = '') {
  if (block.sourceText !== undefined && block.sourceType === block.type && block.sourceSignature === signature(block.children)) {
    return block.sourceText;
  }
  return `${prefix}${serializeInline(block.children)}`;
}

export function serializeArticleBody(value) {
  return value.flatMap((block) => {
    if (block.type === 'bulleted-list') {
      return block.children.map(item => serializeBlock(item, '- '));
    }
    if (block.sourceText !== undefined && block.sourceType === block.type && block.sourceSignature === signature(block.children)) {
      return [block.sourceText];
    }
    const text = serializeInline(block.children);
    if (block.type === 'heading-two') return [`## ${text}`];
    if (block.type === 'heading-three') return [`### ${text}`];
    return [/^(?:#{2,3}|-) /.test(text) ? `\\${text}` : text];
  });
}
