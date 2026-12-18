type Block = string | string[][];

function normalizeText(text: string) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[“”‘’]/g, '')
    .replace(/\s+/g, ' ').trim().replace(/[.!؟?۔]+$/, '');
}

function normalizeBlocks(blocks: Block[]) {
  const content: (string | string[][])[] = [];
  let words: string[] = [];
  for (const block of blocks) {
    if (typeof block === 'string' && !block.startsWith('/ssc-core/')) {
      words.push(block);
      continue;
    }
    if (words.length) content.push(normalizeText(words.join(' ')));
    words = [];
    content.push(typeof block === 'string' ? block : block.map(row => row.map(normalizeText)));
  }
  if (words.length) content.push(normalizeText(words.join(' ')));
  return JSON.stringify(content);
}

export function coreQuestionSignature(parts: Block[][]) {
  const [stem, ...choices] = parts.map(normalizeBlocks);
  return JSON.stringify([stem, choices.sort()]);
}
