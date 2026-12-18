import React from 'react';
import katex from 'katex';
import { formatEducationalMath, formatExplicitMath, repairMathEscapes } from '@/lib/syllabusMath';
import { educationalLines } from '@/lib/inlineEducationalLists';

export interface ServerMathTextProps {
  text: string;
  className?: string;
  style?: React.CSSProperties;
}

const KATEX_CACHE_LIMIT = 500;
const serverKatexCache = new Map<string, string>();

function renderServerKatex(mathContent: string, displayMode: boolean): string {
  const key = `${displayMode ? 'D' : 'I'}:${mathContent}`;
  const cached = serverKatexCache.get(key);
  if (cached !== undefined) {
    serverKatexCache.delete(key);
    serverKatexCache.set(key, cached);
    return cached;
  }
  const html = katex.renderToString(mathContent, {
    displayMode,
    throwOnError: true,
    trust: false,
    maxExpand: 1000,
    maxSize: 50,
    strict: false,
  });
  if (serverKatexCache.size >= KATEX_CACHE_LIMIT) {
    const oldest = serverKatexCache.keys().next().value;
    if (oldest !== undefined) serverKatexCache.delete(oldest);
  }
  serverKatexCache.set(key, html);
  return html;
}

function cleanAndNormalizeMath(text: string): string {
  if (!text) return '';
  let str = String(text)
    .replace(/20A\s*°?\s*C/g, '20°C')
    .replace(/A°C/g, '°C')
    .replace(/Â°C/g, '°C')
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, content) => '$$' + content + '$$')
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, content) => '$' + content + '$');

  str = str.replace(/\$([^\$]*?)\$/g, (_, content: string) => {
    const fixedContent = content.replace(/^(\s*)_\{/g, '$1{}_{');
    return '$' + fixedContent + '$';
  });

  const parts = str.split(/(\$\$[\s\S]*?\$\$|\$[^\$]+?\$)/g);
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) continue;
    let seg = parts[i];
    if (!seg) continue;

    seg = seg.replace(
      /(?:_\{([0-9]+)\}\^\{([0-9]+)\}|\^\{([0-9]+)\}_\{([0-9]+)\})(\\text\{[A-Za-z]+\}|[A-Za-z]+)/g,
      (_, b1, t1, t2, b2, el) => {
        const sub = b1 || b2;
        const sup = t1 || t2;
        return '${}_{' + sub + '}^{' + sup + '}' + el + '$';
      },
    );
    seg = seg.replace(/([−-]?\\(?:[dt]?frac)\{[^{}]*\}\{[^{}]*\})/g, (_, content) => '$' + content + '$');
    seg = seg.replace(/([−-]?\\sqrt\{[^{}]*\})/g, (_, content) => '$' + content + '$');
    seg = seg.replace(/([0-9.]+\s*\\times\s*10\^\{?-?[0-9]+\}?|10\^\{?-?[0-9]+\}?)/g, '$$$1$$');

    if (
      !seg.includes('$') &&
      !seg.includes(' ') &&
      !seg.includes('<') &&
      !seg.includes('>') &&
      !seg.includes('`') &&
      !seg.includes('*') &&
      !seg.includes('/') &&
      !/^(?:[A-Za-z]:\\|\\\\)/.test(seg) &&
      (seg.includes('\\') || seg.includes('^') || seg.includes('_'))
    ) {
      const trimmed = seg.replace(/^(\s*)_\{/g, '$1{}_{');
      seg = '$' + trimmed + '$';
    }

    parts[i] = seg;
  }
  return parts.join('');
}

function renderInlineMarkdown(
  segment: string,
  keyPrefix: string,
  plain: (text: string) => React.ReactNode = (text) => text,
): React.ReactNode[] {
  if (!segment) return [];
  const tokenRegex = /(`[^`]+`|<u>[^<>\n]+<\/u>|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|~~[^~]+~~|\*(?!\s)[^*\n]+?(?<!\s)\*)/g;
  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(segment)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(plain(segment.slice(lastIdx, match.index)));
    }
    const token = match[0];
    const k = `${keyPrefix}-${match.index}`;
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(<code key={k}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('<u>')) {
      nodes.push(<u key={k}>{renderInlineMarkdown(token.slice(3, -4), k, plain)}</u>);
    } else if (token.startsWith('***') && token.endsWith('***')) {
      nodes.push(
        <strong key={k}>
          <em>{renderInlineMarkdown(token.slice(3, -3), k, plain)}</em>
        </strong>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={k}>{renderInlineMarkdown(token.slice(2, -2), k, plain)}</strong>);
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(<del key={k}>{renderInlineMarkdown(token.slice(2, -2), k, plain)}</del>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={k}>{renderInlineMarkdown(token.slice(1, -1), k, plain)}</em>);
    } else {
      nodes.push(token);
    }
    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < segment.length) {
    nodes.push(plain(segment.slice(lastIdx)));
  }
  return nodes;
}

/**
 * Pure React Server Component for rendering inline and display LaTeX via KaTeX
 * on the server with zero client-side KaTeX bundle cost.
 */
export default function ServerMathText({ text, className, style }: ServerMathTextProps) {
  if (!text) return null;

  const lines = educationalLines(text);
  if (!text.includes('```') && (lines.filter((line) => line.marker).length > 1 || lines.some((line) => line.kind === 'bullet'))) {
    return (
      <span className={className} style={{ display: 'block', ...style }}>
        {lines.map((line, index) => (
          <span
            key={index}
            style={{
              display: line.marker ? 'flex' : 'block',
              gap: '0.5rem',
              marginBottom: '0.35rem',
              paddingLeft: line.kind === 'roman' ? '1.1rem' : 0,
            }}
          >
            {line.marker && (
              <span style={{ minWidth: line.kind === 'roman' ? '1.65rem' : '1.35rem', fontWeight: line.kind === 'roman' ? 400 : 700 }}>
                {line.marker}
              </span>
            )}
            <span style={{ minWidth: 0, flex: 1 }}>
              <ServerMathText text={line.body} />
            </span>
          </span>
        ))}
      </span>
    );
  }

  const processableText = text
    .split(/(```[\s\S]*?```|`[^`\n]*`|<u>[^<>\n]+<\/u>)/g)
    .map((part, i) => (i % 2 ? part : formatEducationalMath(cleanAndNormalizeMath(repairMathEscapes(part)))))
    .join('');

  let marker = '\uE000';
  while (processableText.includes(marker)) marker += '\uE000';
  const parts: React.ReactNode[] = [];
  let markdown = '';
  const protect = () => {
    markdown += `${marker}${parts.length - 1}\uE001`;
  };
  const regex = /(```[\s\S]*?```|`[^`\n]*`|\$\$[\s\S]*?\$\$|\$[^\$\n]+?\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(processableText)) !== null) {
    if (match.index > lastIndex) {
      markdown += processableText.substring(lastIndex, match.index);
    }

    const matchedStr = match[0];
    if (matchedStr.startsWith('`')) {
      const fenced = matchedStr.startsWith('```');
      if (fenced) {
        const body = matchedStr.slice(3, -3);
        const fence = /^([\w+-]*)\r?\n/.exec(body);
        parts.push(
          <code key={`code-${match.index}`} style={{ display: 'block', whiteSpace: 'pre-wrap' }}>
            {body.slice(fence?.[0].length ?? 0)}
          </code>,
        );
      } else {
        parts.push(...renderInlineMarkdown(matchedStr, `code-${match.index}`));
      }
      protect();
      lastIndex = regex.lastIndex;
      continue;
    }

    const isDisplayMode = matchedStr.startsWith('$$');
    let mathContent = isDisplayMode ? matchedStr.slice(2, -2).trim() : matchedStr.slice(1, -1).trim();
    mathContent = formatExplicitMath(mathContent);
    try {
      const html = renderServerKatex(mathContent, isDisplayMode);
      parts.push(
        <span
          key={`math-${match.index}`}
          dangerouslySetInnerHTML={{ __html: html }}
          className={isDisplayMode ? 'math-display' : 'math-inline'}
          tabIndex={isDisplayMode ? 0 : undefined}
        />,
      );
    } catch {
      parts.push(matchedStr);
    }
    protect();
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < processableText.length) {
    markdown += processableText.substring(lastIndex);
  }

  const resolve = (segment: string) =>
    segment.split(new RegExp(`(${marker}\\d+\uE001)`, 'g')).map((part, index) =>
      part.startsWith(marker) && part.endsWith('\uE001') ? (
        <React.Fragment key={index}>{parts[Number(part.slice(marker.length, -1))]}</React.Fragment>
      ) : (
        part
      ),
    );

  return (
    <span className={className} style={style}>
      {renderInlineMarkdown(markdown, 'md', resolve)}
    </span>
  );
}
