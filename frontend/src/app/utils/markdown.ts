import DOMPurify from 'dompurify';
import { Marked } from 'marked';

/**
 * Markdown to HTML with a strict policy, since note text becomes markup here:
 *  - raw HTML in the source is shown as text, never rendered;
 *  - only http(s), mailto and in-page (#) links survive, and external links open with rel="noopener noreferrer";
 *  - images are allowed only as inline data: images, never loaded from another site (no tracking pixels);
 *  - task-list checkboxes are read-only;
 *  - the result is passed through DOMPurify with an explicit tag and attribute allowlist.
 */

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const DATA_IMAGE = /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i;
const SAFE_URI = /^(?:https?:|mailto:|#|data:image\/(?:png|jpeg|gif|webp);base64,)/i;

const parser = new Marked({ gfm: true, breaks: false, async: false });
parser.use({
  renderer: {
    // Source HTML is displayed literally.
    html: ({ text }) => escapeHtml(text),
    image: ({ href, text }) =>
      DATA_IMAGE.test(href ?? '') ? `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}">` : escapeHtml(text ? `[image: ${text}]` : '[image]'),
    checkbox: ({ checked }) =>
      `<span class="md-check" role="checkbox" aria-checked="${checked ? 'true' : 'false'}" aria-disabled="true"></span> `,
  },
});

const ALLOWED_TAGS = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'strong', 'em', 'del', 'code', 'pre', 'blockquote',
  'ul', 'ol', 'li', 'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span',
];
const ALLOWED_ATTR = ['href', 'title', 'alt', 'src', 'class', 'role', 'aria-checked', 'aria-disabled', 'rel', 'target', 'start', 'align'];

let hooked = false;
function installHooks(): void {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') ?? '';
      if (/^https?:/i.test(href)) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      } else {
        node.removeAttribute('target');
        node.removeAttribute('rel');
      }
    }
    // Only the renderer's own classes may remain, so note text cannot borrow app styling.
    const cls = node.getAttribute?.('class');
    if (cls && cls !== 'md-check') node.removeAttribute('class');
    // Checkboxes stay inert.
    if (node.tagName === 'SPAN' && node.getAttribute('class') === 'md-check') node.setAttribute('aria-disabled', 'true');
    // A leftover image must be an inline data image.
    if (node.tagName === 'IMG' && !DATA_IMAGE.test(node.getAttribute('src') ?? '')) node.remove();
  });
}

export function renderMarkdown(source: string): string {
  installHooks();
  const html = parser.parse(source) as string;
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOWED_URI_REGEXP: SAFE_URI,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: true, // only aria-checked / aria-disabled are in ALLOWED_ATTR, which still applies
  });
}
