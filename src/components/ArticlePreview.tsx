import { useEffect, useRef, useState } from 'react';
import { Clock, ImageIcon } from 'lucide-react';
import type { BlogFrontmatter } from '@/types';
import {
  countWords,
  formatDisplayDate,
  getRootHostname,
  hydrateHtmlImages,
  markdownToHtml,
  readingTimeMinutes,
  resolveArticleImageUrl,
  slugify,
} from '@/lib/markdown';
import { safeSetHTML } from '@/lib/sanitize';
import { Badge } from '@/components/ui/badge';

interface ArticlePreviewProps {
  docId: string;
  frontmatter: BlogFrontmatter;
  bodyMarkdown: string;
  workspaceRootUrl: string;
  localImages: Record<string, string>;
  filename: string;
}

export function ArticlePreview({
  docId,
  frontmatter,
  bodyMarkdown,
  workspaceRootUrl,
  localImages,
  filename,
}: ArticlePreviewProps) {
  const paneRef = useRef<HTMLDivElement>(null);
  const proseRef = useRef<HTMLDivElement>(null);
  const [heroError, setHeroError] = useState(false);

  const featuredPath = frontmatter.featuredImage.trim();
  const resolvedHeroSrc = resolveArticleImageUrl(
    featuredPath,
    workspaceRootUrl,
    localImages,
  );
  const canRenderHero =
    Boolean(resolvedHeroSrc) &&
    (/^https?:\/\//i.test(resolvedHeroSrc) || /^data:image\//i.test(resolvedHeroSrc)) &&
    !heroError;

  useEffect(() => {
    setHeroError(false);
  }, [resolvedHeroSrc]);

  useEffect(() => {
    if (paneRef.current) {
      paneRef.current.scrollTop = 0;
    }
  }, [docId]);

  useEffect(() => {
    const el = proseRef.current;
    if (!el) return;
    const rawHtml = hydrateHtmlImages(
      markdownToHtml(bodyMarkdown),
      workspaceRootUrl,
      localImages,
    );
    const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
    for (const link of doc.querySelectorAll('a')) {
      const href = link.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href)) {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      }
    }
    safeSetHTML(el, doc.body.innerHTML);
    for (const pre of el.querySelectorAll('pre')) {
      pre.setAttribute('tabindex', '0');
      pre.setAttribute('role', 'region');
      pre.setAttribute('aria-label', 'Code block');
    }
  }, [bodyMarkdown, workspaceRootUrl, localImages]);

  const words = countWords(bodyMarkdown);
  const readMin = readingTimeMinutes(words);
  const authorInitials = (frontmatter.author || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
  const slug = filename.replace(/\.(md|markdown)$/i, '') || slugify(frontmatter.title);
  const host = getRootHostname(workspaceRootUrl) || 'yourblog.com';

  return (
    <div ref={paneRef} className="h-full min-h-0 overflow-y-auto bg-background px-4 py-5 pb-16">
      <article className="mx-auto max-w-[760px] overflow-clip rounded-lg border border-border bg-card shadow-xs">
        {featuredPath && (
          <div className="relative max-h-[250px] min-h-[140px] w-full overflow-hidden border-b border-border bg-muted aspect-[21/9]">
            {canRenderHero ? (
              <img
                src={resolvedHeroSrc}
                alt={`Cover image for ${frontmatter.title || 'blog post'}`}
                className="block h-full w-full object-cover"
                onError={() => setHeroError(true)}
              />
            ) : (
              <div className="hero-dot-bg flex h-full w-full flex-col items-center justify-center gap-1.5 bg-muted/40 p-4 text-center">
                <Badge variant="outline" className="bg-card">
                  <ImageIcon className="h-3 w-3" aria-hidden="true" />
                  {heroError ? 'Image unreachable' : 'Featured Image'}
                </Badge>
                <code className="max-w-full truncate rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                  {resolvedHeroSrc || featuredPath}
                </code>
              </div>
            )}
          </div>
        )}

        <div className="px-9 py-7 max-sm:px-5 max-sm:py-5">
          {frontmatter.categories.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {frontmatter.categories.map((cat) => (
                <Badge key={cat} variant="secondary" className="text-[11px]">
                  {cat}
                </Badge>
              ))}
            </div>
          )}

          <h1 className="mb-3 font-serif text-[clamp(1.7rem,3vw,2.25rem)] font-semibold leading-tight tracking-tight text-foreground">
            {frontmatter.title || 'Untitled Blog Post'}
          </h1>

          {frontmatter.excerpt && (
            <p className="mb-4 font-serif text-[1.08rem] italic leading-relaxed text-muted-foreground">
              {frontmatter.excerpt}
            </p>
          )}

          <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border pb-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span
                aria-hidden="true"
                className="inline-grid h-5 w-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground"
              >
                {authorInitials}
              </span>
              <span>{frontmatter.author || 'Anonymous'}</span>
            </span>
            <span>{formatDisplayDate(frontmatter.pubDate)}</span>
            {frontmatter.modDate && frontmatter.modDate !== frontmatter.pubDate && (
              <span>Updated {formatDisplayDate(frontmatter.modDate)}</span>
            )}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {readMin} min read
            </span>
          </div>

          <div ref={proseRef} className="prose-editorial" />

          {frontmatter.tags.length > 0 && (
            <div
              className="mt-7 flex flex-wrap gap-1.5 border-t border-border pt-4"
              aria-label="Post tags"
            >
              {frontmatter.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="text-[11px] font-normal">
                  #{tag}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </article>

      <details className="mx-auto mt-3.5 max-w-[760px] rounded-lg border border-border bg-card px-4 py-2.5 text-xs">
        <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
          SEO &amp; Metadata Summary
        </summary>
        <div className="mt-3 grid gap-2.5">
          <div className="rounded-md border border-border bg-background px-3 py-2">
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Search Snippet
            </div>
            <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {host} › blog › {slug}
            </div>
            <div className="truncate text-[13.5px] font-medium text-[#1a0dab] dark:text-[#8ab4f8]">
              {frontmatter.title || 'Untitled'}
            </div>
            <div className="line-clamp-2 text-[11.5px] text-muted-foreground">
              {frontmatter.description || frontmatter.excerpt || 'No meta description set.'}
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <dt className="font-medium text-foreground">rootUrl</dt>
            <dd className="truncate font-mono">{workspaceRootUrl || '—'}</dd>
            <dt className="font-medium text-foreground">pubDate</dt>
            <dd className="font-mono">{frontmatter.pubDate || '—'}</dd>
            <dt className="font-medium text-foreground">modDate</dt>
            <dd className="font-mono">{frontmatter.modDate || '—'}</dd>
            <dt className="font-medium text-foreground">featuredImage</dt>
            <dd className="truncate font-mono">{frontmatter.featuredImage || '—'}</dd>
          </dl>
        </div>
      </details>
    </div>
  );
}
