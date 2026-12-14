import yaml from 'js-yaml';
import { marked } from 'marked';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import type { BlogDocument, BlogFrontmatter } from '../types';

const FRONTMATTER_REGEX = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function createEmptyFrontmatter(defaultAuthor = ''): BlogFrontmatter {
  const now = new Date().toISOString();
  return {
    title: '',
    author: defaultAuthor,
    pubDate: now,
    modDate: now,
    categories: [],
    tags: [],
    featuredImage: '',
    excerpt: '',
    description: '',
    extra: {},
  };
}

function normalizeStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item ?? '').trim())
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeDateString(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return '';
}

export interface ParsedMarkdownDocument {
  frontmatter: BlogFrontmatter;
  bodyMarkdown: string;
  hasFrontmatter: boolean;
  yamlError?: string;
}

export function parseMarkdownDocument(raw: string): ParsedMarkdownDocument {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(FRONTMATTER_REGEX);

  if (!match) {
    return {
      frontmatter: createEmptyFrontmatter(),
      bodyMarkdown: normalized.replace(/^\uFEFF/, ''),
      hasFrontmatter: false,
    };
  }

  const yamlSource = match[1];
  const bodyMarkdown = normalized.slice(match[0].length).replace(/^\n+/, '');

  try {
    const parsed = yaml.load(yamlSource, { schema: yaml.JSON_SCHEMA });
    const record =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};

    const knownKeys = new Set([
      'title',
      'author',
      'pubDate',
      'modDate',
      'categories',
      'tags',
      'featuredImage',
      'excerpt',
      'description',
    ]);

    const extra: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(record)) {
      if (!knownKeys.has(key)) {
        extra[key] = val;
      }
    }

    return {
      frontmatter: {
        title: record.title != null ? String(record.title) : '',
        author: record.author != null ? String(record.author) : '',
        pubDate: normalizeDateString(record.pubDate),
        modDate: normalizeDateString(record.modDate),
        categories: normalizeStringArray(record.categories),
        tags: normalizeStringArray(record.tags),
        featuredImage: record.featuredImage != null ? String(record.featuredImage) : '',
        excerpt: record.excerpt != null ? String(record.excerpt) : '',
        description: record.description != null ? String(record.description) : '',
        extra,
      },
      bodyMarkdown,
      hasFrontmatter: true,
    };
  } catch (err) {
    return {
      frontmatter: createEmptyFrontmatter(),
      bodyMarkdown,
      hasFrontmatter: true,
      yamlError: err instanceof Error ? err.message : 'Invalid YAML frontmatter.',
    };
  }
}

function formatYamlDate(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '""';
  if (ISO_DATE_REGEX.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }
  return JSON.stringify(trimmed);
}

function formatYamlInlineArray(items: string[]): string {
  return `[${items.map((item) => JSON.stringify(item)).join(', ')}]`;
}

export function serializeFrontmatter(fm: BlogFrontmatter): string {
  const lines: string[] = [
    '---',
    `title: ${JSON.stringify(fm.title)}`,
    `author: ${JSON.stringify(fm.author)}`,
    `pubDate: ${formatYamlDate(fm.pubDate)}`,
    `modDate: ${formatYamlDate(fm.modDate)}`,
    `categories: ${formatYamlInlineArray(fm.categories)}`,
    `tags: ${formatYamlInlineArray(fm.tags)}`,
    `featuredImage: ${JSON.stringify(fm.featuredImage)}`,
    `excerpt: ${JSON.stringify(fm.excerpt)}`,
    `description: ${JSON.stringify(fm.description)}`,
  ];

  const extraKeys = Object.keys(fm.extra ?? {});
  if (extraKeys.length > 0) {
    const dumped = yaml
      .dump(fm.extra, { lineWidth: -1, noRefs: true })
      .trimEnd();
    if (dumped) {
      lines.push(dumped);
    }
  }

  lines.push('---');
  return lines.join('\n');
}

export function serializeMarkdownDocument(fm: BlogFrontmatter, bodyMarkdown: string): string {
  const front = serializeFrontmatter(fm);
  const body = bodyMarkdown.replace(/\r\n/g, '\n').replace(/^\n+/, '').replace(/\s+$/, '');
  return body ? `${front}\n\n${body}\n` : `${front}\n`;
}

marked.setOptions({
  gfm: true,
  breaks: false,
});

export function markdownToHtml(markdown: string): string {
  const clean = markdown.replace(/\r\n/g, '\n');
  if (!clean.trim()) return '<p></p>';
  const parsed = marked.parse(clean, { async: false });
  return typeof parsed === 'string' ? parsed : '';
}

function createTurndownService(): TurndownService {
  const service = new TurndownService({
    headingStyle: 'atx',
    hr: '---',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    fence: '```',
    emDelimiter: '*',
    strongDelimiter: '**',
    linkStyle: 'inlined',
  });

  service.use(gfm);

  // Preserve underline tags since Markdown has no native underline syntax.
  service.addRule('underline', {
    filter: ['u'],
    replacement: (content) => (content.trim() ? `<u>${content}</u>` : ''),
  });

  // Preserve highlight tags cleanly.
  service.addRule('mark', {
    filter: ['mark'],
    replacement: (content) => (content.trim() ? `<mark>${content}</mark>` : ''),
  });

  // Tiptap task lists: <ul data-type="taskList"><li data-checked="true|false"><label><input type="checkbox"></label><div><p>text</p></div></li></ul>
  service.addRule('taskListItem', {
    filter: (node) =>
      node.nodeName === 'LI' &&
      node.getAttribute('data-type') === 'taskItem',
    replacement: (content, node) => {
      const el = node as HTMLElement;
      const checked = el.getAttribute('data-checked') === 'true';
      const cleaned = content
        .replace(/^\n+/, '')
        .replace(/\n+$/, '')
        .replace(/\n/gm, '\n  ');
      return `- [${checked ? 'x' : ' '}] ${cleaned}\n`;
    },
  });

  // Remove empty wrapper labels generated inside task items.
  service.addRule('taskListCheckboxLabel', {
    filter: (node) =>
      node.nodeName === 'LABEL' &&
      node.parentElement?.getAttribute('data-type') === 'taskItem',
    replacement: () => '',
  });

  // Keep clean list spacing without ProseMirror <p> wrapper bloat.
  service.addRule('listItemParagraph', {
    filter: (node) =>
      node.nodeName === 'P' &&
      node.parentElement?.nodeName === 'LI',
    replacement: (content) => content,
  });

  // Clean ordered and unordered list formatting with compact spacing.
  service.addRule('tightListItem', {
    filter: (node) =>
      node.nodeName === 'LI' &&
      node.getAttribute('data-type') !== 'taskItem',
    replacement: (content, node, options) => {
      let cleaned = content
        .replace(/^\n+/, '')
        .replace(/\n+$/, '')
        .replace(/\n/gm, '\n    ');

      const parent = node.parentNode as HTMLElement | null;
      let prefix = `${options.bulletListMarker} `;
      if (parent?.nodeName === 'OL') {
        const start = parent.getAttribute('start');
        const index = Array.prototype.indexOf.call(parent.children, node);
        prefix = `${(start ? Number(start) : 1) + index}. `;
      }

      const nextSibling = node.nextSibling;
      return `${prefix}${cleaned}${nextSibling ? '\n' : ''}`;
    },
  });

  // Avoid double-escaping already clean markdown link text or raw paths in href.
  service.addRule('cleanImage', {
    filter: 'img',
    replacement: (_content, node) => {
      const el = node as HTMLImageElement;
      const alt = el.getAttribute('alt') || '';
      const src = el.getAttribute('data-original-src') || el.getAttribute('src') || '';
      const title = el.getAttribute('title');
      if (!src) return '';
      const titlePart = title ? ` ${JSON.stringify(title)}` : '';
      return `![${alt}](${src}${titlePart})`;
    },
  });

  return service;
}

const turndown = createTurndownService();

export function htmlToMarkdown(html: string): string {
  const trimmed = html.trim();
  if (!trimmed || trimmed === '<p></p>') return '';
  return turndown
    .turndown(trimmed)
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || 'untitled-post'
  );
}

export function countWords(markdown: string): number {
  const stripped = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]+`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~|-]+/g, ' ')
    .trim();
  if (!stripped) return 0;
  return stripped.split(/\s+/).filter(Boolean).length;
}

export function readingTimeMinutes(words: number): number {
  return Math.max(1, Math.round(words / 220));
}

export function getDocumentModifiedTimestamp(doc: BlogDocument): number {
  const parsed = Date.parse(doc.frontmatter.modDate);
  return Number.isNaN(parsed) ? doc.updatedAt : parsed;
}

export function compareByModifiedDate(a: BlogDocument, b: BlogDocument): number {
  const diff = getDocumentModifiedTimestamp(b) - getDocumentModifiedTimestamp(a);
  return diff !== 0 ? diff : b.updatedAt - a.updatedAt;
}

export function formatDisplayDate(iso: string): string {
  if (!iso) return 'Undated';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.round((Date.now() - timestamp) / 1000);
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(new Date(timestamp));
}

/**
 * Converts an ISO-8601 UTC timestamp to a `datetime-local` input value (in local time).
 */
export function isoToLocalDateTimeInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Converts a `datetime-local` input value back to a UTC ISO-8601 string with `.000Z`.
 */
export function localDateTimeInputToIso(localValue: string): string {
  if (!localValue) return '';
  const d = new Date(localValue);
  if (Number.isNaN(d.getTime())) return localValue;
  return d.toISOString();
}

export function isValidSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('#')
  ) {
    return true;
  }
  if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

/**
 * Normalizes a workspace root website URL to use https:// without a trailing slash.
 * Examples:
 *   "example.com"               -> "https://example.com"
 *   "http://example.com/"       -> "https://example.com"
 *   "https://example.com/blog/" -> "https://example.com/blog"
 */
export function normalizeRootUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  let candidate = trimmed;
  if (candidate.startsWith('//')) {
    candidate = `https:${candidate}`;
  } else if (/^http:\/\//i.test(candidate)) {
    candidate = candidate.replace(/^http:\/\//i, 'https://');
  } else if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') {
      parsed.protocol = 'https:';
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return '';
  }
}

export function getRootHostname(rootUrl: string): string {
  const normalized = normalizeRootUrl(rootUrl);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    return `${parsed.host}${parsed.pathname === '/' ? '' : parsed.pathname}`;
  } catch {
    return '';
  }
}

/**
 * Resolves an image src inside frontmatter or Markdown body.
 * Priority:
 * 1. Explicit local preview upload stored in IndexedDB for this exact path.
 * 2. Absolute https://, http://, or data:image/ URLs.
 * 3. Protocol-relative // URLs upgraded to https://.
 * 4. Root-relative (/images/...) or relative paths joined against workspace rootUrl (forced https://).
 */
export function resolveArticleImageUrl(
  rawSrc: string,
  rootUrl: string,
  localImages: Record<string, string>,
): string {
  const src = rawSrc.trim();
  if (!src) return '';
  if (localImages[src]) return localImages[src];
  if (/^data:image\//i.test(src) || /^https?:\/\//i.test(src)) {
    return src;
  }
  if (src.startsWith('//')) {
    return `https:${src}`;
  }
  const normalizedRoot = normalizeRootUrl(rootUrl);
  if (!normalizedRoot) return src;
  try {
    if (src.startsWith('/')) {
      const origin = new URL(normalizedRoot).origin;
      return new URL(src, origin).href;
    }
    return new URL(src, `${normalizedRoot}/`).href;
  } catch {
    return src;
  }
}

/**
 * Hydrates relative <img> sources in parsed HTML against local previews and the workspace root URL,
 * storing the clean original src in `data-original-src` so exports keep the original Markdown path.
 */
export function hydrateHtmlImages(
  html: string,
  rootUrl: string,
  localImages: Record<string, string>,
): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const img of doc.querySelectorAll('img')) {
    const rawSrc = img.getAttribute('src') || '';
    if (!rawSrc) continue;
    const resolved = resolveArticleImageUrl(rawSrc, rootUrl, localImages);
    if (resolved && resolved !== rawSrc) {
      img.setAttribute('data-original-src', rawSrc);
      img.setAttribute('src', resolved);
    }
    if (!img.getAttribute('loading')) {
      img.setAttribute('loading', 'lazy');
    }
  }
  return doc.body.innerHTML;
}
