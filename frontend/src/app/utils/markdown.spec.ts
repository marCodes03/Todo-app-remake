import { renderMarkdown } from './markdown';

const html = (src: string) => renderMarkdown(src);
const dom = (src: string) => {
  const t = document.createElement('template');
  t.innerHTML = renderMarkdown(src);
  return t.content;
};

describe('renderMarkdown: formatting', () => {
  it('renders GitHub-flavored Markdown', () => {
    const out = html(
      ['# Title', '', 'Some **bold**, *italic* and ~~gone~~ text with `code`.', '', '- one', '- two', '', '1. first', '2. second', '', '> quote', '', '```', 'let x = 1;', '```', '', '| a | b |', '|---|---|', '| 1 | 2 |'].join('\n'),
    );
    expect(out).toContain('<h1>Title</h1>');
    expect(out).toContain('<strong>bold</strong>');
    expect(out).toContain('<em>italic</em>');
    expect(out).toContain('<del>gone</del>');
    expect(out).toContain('<code>code</code>');
    expect(out).toContain('<ul>');
    expect(out).toContain('<ol>');
    expect(out).toContain('<blockquote>');
    expect(out).toContain('<pre><code>let x = 1;');
    expect(out).toContain('<table>');
  });

  it('renders task lists as inert checkboxes', () => {
    const out = html('- [x] done\n- [ ] todo');
    expect(out).toContain('role="checkbox"');
    expect(out).toContain('aria-checked="true"');
    expect(out).toContain('aria-checked="false"');
    expect(out).toContain('aria-disabled="true"');
    expect(out).not.toContain('<input');
  });

  it('opens external links safely and leaves in-page and mailto links alone', () => {
    const a = dom('[site](https://example.com) [mail](mailto:a@b.co) [top](#top)').querySelectorAll('a');
    expect(a[0]!.getAttribute('target')).toBe('_blank');
    expect(a[0]!.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a[1]!.getAttribute('href')).toBe('mailto:a@b.co');
    expect(a[1]!.getAttribute('target')).toBeNull();
    expect(a[2]!.getAttribute('href')).toBe('#top');
  });
});

describe('renderMarkdown: hostile input', () => {
  const dangerous = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<iframe src="https://evil.example"></iframe>',
    '<svg onload=alert(1)></svg>',
    '<style>body{display:none}</style>',
    '<form action="https://evil.example"><input name=pw></form>',
    '<a href="javascript:alert(1)">x</a>',
    '<div onclick="alert(1)">x</div>',
    '<object data="x"></object><embed src="x">',
    '<meta http-equiv="refresh" content="0;url=https://evil.example">',
  ];

  it('shows raw HTML as text instead of rendering it', () => {
    for (const src of dangerous) {
      const root = dom(src);
      expect(root.querySelector('script, iframe, svg, style, form, input, object, embed, meta, img, div'), src).toBeNull();
      expect(root.querySelector('a[href]'), src).toBeNull();
    }
    expect(html('<script>alert(1)</script>')).toContain('&lt;script&gt;');
  });

  it('drops javascript:, vbscript: and data: html links, in any case or entity encoding', () => {
    const links = [
      '[x](javascript:alert(1))',
      '[x](JaVaScRiPt:alert(1))',
      '[x](vbscript:msgbox(1))',
      '[x](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)',
      '[x](&#106;avascript:alert(1))',
      '[x](  javascript:alert(1))',
      '[x](file:///etc/passwd)',
    ];
    for (const src of links) {
      for (const a of Array.from(dom(src).querySelectorAll('a'))) {
        expect(a.getAttribute('href') ?? '', src).not.toMatch(/^\s*(javascript|vbscript|data|file):/i);
      }
    }
  });

  it('never loads a remote image; only inline data images are kept', () => {
    expect(dom('![tracking pixel](https://evil.example/p.gif)').querySelector('img')).toBeNull();
    expect(html('![tracking pixel](https://evil.example/p.gif)')).toContain('[image: tracking pixel]');
    expect(dom('![x](//evil.example/p.gif)').querySelector('img')).toBeNull();
    expect(dom('![x](javascript:alert(1))').querySelector('img')).toBeNull();
    expect(dom('![x](data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+)').querySelector('img')).toBeNull();

    const ok = dom('![dot](data:image/png;base64,iVBORw0KGgo=)').querySelector('img');
    expect(ok?.getAttribute('src')).toBe('data:image/png;base64,iVBORw0KGgo=');
  });

  it('keeps note text from borrowing app classes or ids', () => {
    const root = dom('<span class="btn-primary" id="x">hi</span> and [a](https://example.com "t")');
    // The raw HTML is shown as text; no element may carry app classes or ids.
    expect(root.querySelector('.btn-primary, [id]')).toBeNull();
    expect(root.querySelector('span')).toBeNull();
    expect(root.querySelector('a')?.getAttribute('class')).toBeNull();
  });

  it('survives empty, huge and malformed input', () => {
    expect(html('')).toBe('');
    expect(() => html('*'.repeat(50_000))).not.toThrow();
    expect(() => html('[[[[[ ]]]](((((')).not.toThrow();
    expect(() => html('<'.repeat(10_000))).not.toThrow();
  });
});
