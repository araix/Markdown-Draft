import DOMPurify from 'dompurify';

const ALLOWED_ELEMENTS = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'br', 'hr',
  'strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark', 'sub', 'sup', 'small',
  'code', 'pre', 'blockquote',
  'ul', 'ol', 'li',
  'a', 'img', 'figure', 'figcaption',
  'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'input', 'div', 'span',
];

const ALLOWED_ATTRIBUTES = [
  'href', 'title', 'target', 'rel',
  'src', 'alt', 'width', 'height', 'loading',
  'class', 'type', 'checked', 'disabled', 'start', 'colspan', 'rowspan', 'scope',
  'data-type', 'data-checked', 'data-original-src',
];

const SANITIZER_CONFIG = {
  elements: ALLOWED_ELEMENTS,
  attributes: ALLOWED_ATTRIBUTES,
};

/**
 * Sanitizes HTML using DOMPurify (for string pipelines like Tiptap setContent).
 */
export function sanitizeHtmlString(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_ELEMENTS, '#text'],
    ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|\/|\.\/|\.\.\/|#|data:image\/(?:png|jpe?g|gif|webp|avif);base64,)/i,
    KEEP_CONTENT: false,
  });
}

/**
 * Safely parses and inserts HTML into an element.
 * Uses the native Element.setHTML() Sanitizer API when available, falling back
 * to DOMPurify configured to match native allowlist behavior.
 */
export function safeSetHTML(el: HTMLElement, html: string): void {
  const clean = sanitizeHtmlString(html);
  const elWithSanitizer = el as HTMLElement & {
    setHTML?: (input: string, options?: { sanitizer?: typeof SANITIZER_CONFIG }) => void;
  };
  if (typeof elWithSanitizer.setHTML === 'function') {
    elWithSanitizer.setHTML(clean, { sanitizer: SANITIZER_CONFIG });
    return;
  }
  el.innerHTML = clean;
}
