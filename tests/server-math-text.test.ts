import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ServerMathText from '@/components/ServerMathText';

describe('ServerMathText', () => {
  it('renders inline and display LaTeX to KaTeX HTML on the server', () => {
    const inlineHtml = renderToStaticMarkup(
      createElement(ServerMathText, { text: 'Force is given by $F = ma$ and pressure $P = \\frac{F}{A}$.' }),
    );
    expect(inlineHtml).toContain('class="math-inline"');
    expect(inlineHtml).toContain('class="katex"');
    expect(inlineHtml).toContain('Force is given by');

    const displayHtml = renderToStaticMarkup(
      createElement(ServerMathText, { text: '$$v = f\\lambda$$' }),
    );
    expect(displayHtml).toContain('class="math-display"');
    expect(displayHtml).toContain('class="katex-display"');
  });

  it('preserves inline markdown formatting alongside KaTeX expressions', () => {
    const html = renderToStaticMarkup(
      createElement(ServerMathText, { text: '**Kinetic energy** is $E_k = \\frac{1}{2}mv^2$.' }),
    );
    expect(html).toContain('<strong>Kinetic energy</strong>');
    expect(html).toContain('class="katex"');
  });

  it('returns empty markup for empty text', () => {
    expect(renderToStaticMarkup(createElement(ServerMathText, { text: '' }))).toBe('');
  });
});
