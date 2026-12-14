import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Globe,
  ImagePlus,
  Plus,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BlogFrontmatter } from '@/types';
import {
  formatDisplayDate,
  getRootHostname,
  isoToLocalDateTimeInput,
  localDateTimeInputToIso,
  resolveArticleImageUrl,
  slugify,
} from '@/lib/markdown';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ChipInput } from './ChipInput';

interface MetadataPanelProps {
  frontmatter: BlogFrontmatter;
  onChange: (patch: Partial<BlogFrontmatter>) => void;
  allCategories: string[];
  allTags: string[];
  workspaceRootUrl: string;
  onEditWorkspace: () => void;
  localImages: Record<string, string>;
  onAttachLocalImage: (pathKey: string, dataUrl: string) => void;
  onRemoveLocalImage: (pathKey: string) => void;
  filename: string;
}

export function MetadataPanel({
  frontmatter,
  onChange,
  allCategories,
  allTags,
  workspaceRootUrl,
  onEditWorkspace,
  localImages,
  onAttachLocalImage,
  onRemoveLocalImage,
  filename,
}: MetadataPanelProps) {
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [newExtraKey, setNewExtraKey] = useState('');
  const [newExtraVal, setNewExtraVal] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const heroUploadRef = useRef<HTMLInputElement>(null);

  const featuredPath = frontmatter.featuredImage.trim();
  const resolvedHeroSrc = resolveArticleImageUrl(
    featuredPath,
    workspaceRootUrl,
    localImages,
  );

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedHeroSrc]);

  const canAttemptHeroImg =
    Boolean(resolvedHeroSrc) &&
    (/^https?:\/\//i.test(resolvedHeroSrc) || /^data:image\//i.test(resolvedHeroSrc));
  const showHeroImg = canAttemptHeroImg && !imgFailed;
  const isLocalMapped = Boolean(featuredPath && localImages[featuredPath]);

  const descLen = frontmatter.description.length;
  const meterPct = Math.min(100, Math.round((descLen / 160) * 100));
  const meterTone =
    descLen > 160 ? 'bg-destructive' : descLen >= 110 ? 'bg-success' : 'bg-warning';

  const authorInitials = (frontmatter.author || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleHeroFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const cleanName = file.name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
      const targetPath = featuredPath || `/images/${cleanName}`;
      setImgFailed(false);
      onAttachLocalImage(targetPath, dataUrl);
      if (!featuredPath) {
        onChange({ featuredImage: targetPath });
      }
    };
    reader.readAsDataURL(file);
  };

  const extraEntries = Object.entries(frontmatter.extra ?? {});

  const addExtraField = () => {
    const key = newExtraKey.trim();
    if (!key) return;
    onChange({ extra: { ...(frontmatter.extra ?? {}), [key]: newExtraVal } });
    setNewExtraKey('');
    setNewExtraVal('');
  };

  const updateExtraValue = (key: string, value: string) => {
    onChange({ extra: { ...(frontmatter.extra ?? {}), [key]: value } });
  };

  const removeExtraKey = (key: string) => {
    const nextExtra = { ...(frontmatter.extra ?? {}) };
    delete nextExtra[key];
    onChange({ extra: nextExtra });
  };

  const displaySlug = filename.replace(/\.(md|markdown)$/i, '') || slugify(frontmatter.title);
  const displayHost = getRootHostname(workspaceRootUrl) || 'yourblog.com';

  return (
    <>
      <input
        ref={heroUploadRef}
        id="hero-image-upload"
        name="heroImageUpload"
        type="file"
        accept="image/*"
        className="visually-hidden"
        onChange={(e) => {
          handleHeroFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {featuredPath ? (
        <div className="relative max-h-[240px] min-h-[140px] w-full overflow-hidden border-b border-border bg-muted aspect-[21/9]">
          {showHeroImg ? (
            <>
              <img
                src={resolvedHeroSrc}
                alt={`Featured image for ${frontmatter.title || 'blog post'}`}
                className="block h-full w-full object-cover"
                onError={() => setImgFailed(true)}
              />
              <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-md border border-border bg-card/90 p-1 shadow-sm backdrop-blur-xs">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => heroUploadRef.current?.click()}
                >
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  Replace
                </Button>
                {isLocalMapped && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => onRemoveLocalImage(featuredPath)}
                  >
                    Clear local
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div className="hero-dot-bg flex h-full w-full flex-col items-center justify-center gap-2 bg-muted/40 p-4 text-center">
              <Badge variant="outline" className="bg-card">
                <ImagePlus className="h-3 w-3" aria-hidden="true" />
                {imgFailed ? 'Image could not be loaded from URL' : 'Featured image path'}
              </Badge>
              <code className="max-w-full truncate rounded-md border border-border bg-card px-2.5 py-1 font-mono text-[11px] text-foreground">
                {canAttemptHeroImg ? resolvedHeroSrc : featuredPath}
              </code>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <Button
                  type="button"
                  size="xs"
                  onClick={() => heroUploadRef.current?.click()}
                >
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  Attach local preview
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={onEditWorkspace}
                >
                  <Globe className="h-3 w-3" aria-hidden="true" />
                  {workspaceRootUrl ? 'Change root URL' : 'Set root URL'}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="px-7 pt-3 max-sm:px-4">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => heroUploadRef.current?.click()}
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add featured image
          </Button>
        </div>
      )}

      {/* Article Header */}
      <div className="px-7 pt-5 pb-3 max-sm:px-4">
        {!inspectorOpen && frontmatter.categories.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5" aria-label="Categories">
            {frontmatter.categories.map((cat) => (
              <Badge key={cat} variant="secondary" className="text-[11px] font-medium">
                {cat}
              </Badge>
            ))}
          </div>
        )}

        <label htmlFor="article-title-input" className="visually-hidden">
          Article title
        </label>
        <textarea
          id="article-title-input"
          rows={1}
          value={frontmatter.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="Write your post title…"
          className="field-auto w-full resize-none overflow-hidden rounded-sm bg-transparent font-serif text-[clamp(1.5rem,2.7vw,2.1rem)] font-semibold leading-tight tracking-tight text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
        />

        {!inspectorOpen && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span
                aria-hidden="true"
                className="inline-grid h-5 w-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground"
              >
                {authorInitials}
              </span>
              <span>{frontmatter.author || 'Anonymous'}</span>
            </span>
            <span>Published {formatDisplayDate(frontmatter.pubDate)}</span>
            {frontmatter.modDate && frontmatter.modDate !== frontmatter.pubDate && (
              <span>Updated {formatDisplayDate(frontmatter.modDate)}</span>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Compact Frontmatter Inspector */}
      <Collapsible
        open={inspectorOpen}
        onOpenChange={setInspectorOpen}
        className="mx-7 mb-4 rounded-md border border-border bg-muted/35 max-sm:mx-4"
      >
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-foreground transition-colors outline-none hover:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="inline-flex items-center gap-1.5">
              {inspectorOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              )}
              <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              Frontmatter &amp; SEO
            </span>
            {!inspectorOpen && (
              <span className="truncate text-[11px] font-normal text-muted-foreground">
                {frontmatter.tags.length} {frontmatter.tags.length === 1 ? 'tag' : 'tags'} · SEO {descLen}/160
              </span>
            )}
          </button>
        </CollapsibleTrigger>

        <CollapsibleContent className="border-t border-border px-3 py-3">
          <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
            <div className="grid gap-1">
              <Label htmlFor="fm-author">Author</Label>
              <Input
                id="fm-author"
                value={frontmatter.author}
                onChange={(e) => onChange({ author: e.target.value })}
                placeholder="Araix Rand"
              />
            </div>

            <div className="grid gap-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="fm-featured-image">Featured Image</Label>
                <button
                  type="button"
                  onClick={() => heroUploadRef.current?.click()}
                  className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                  Upload local
                </button>
              </div>
              <Input
                id="fm-featured-image"
                className="font-mono text-xs"
                value={frontmatter.featuredImage}
                onChange={(e) => {
                  setImgFailed(false);
                  onChange({ featuredImage: e.target.value });
                }}
                placeholder="/images/cover-image.webp"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
              />
            </div>

            <div className="grid gap-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="fm-pub-date">Publish Date</Label>
                <button
                  type="button"
                  onClick={() => onChange({ pubDate: new Date().toISOString() })}
                  className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                  Set now
                </button>
              </div>
              <Input
                id="fm-pub-date"
                type="datetime-local"
                className="text-xs"
                value={isoToLocalDateTimeInput(frontmatter.pubDate)}
                onChange={(e) =>
                  onChange({ pubDate: localDateTimeInputToIso(e.target.value) })
                }
              />
              <span className="truncate font-mono text-[10px] text-muted-foreground">
                {frontmatter.pubDate || 'No UTC timestamp'}
              </span>
            </div>

            <div className="grid gap-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="fm-mod-date">Modified Date</Label>
                <button
                  type="button"
                  onClick={() => onChange({ modDate: new Date().toISOString() })}
                  className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                  Update now
                </button>
              </div>
              <Input
                id="fm-mod-date"
                type="datetime-local"
                className="text-xs"
                value={isoToLocalDateTimeInput(frontmatter.modDate)}
                onChange={(e) =>
                  onChange({ modDate: localDateTimeInputToIso(e.target.value) })
                }
              />
              <span className="truncate font-mono text-[10px] text-muted-foreground">
                {frontmatter.modDate || 'No UTC timestamp'}
              </span>
            </div>

            <div className="sm:col-span-2">
              <ChipInput
                id="fm-categories"
                label="Categories"
                values={frontmatter.categories}
                onChange={(categories) => onChange({ categories })}
                suggestions={allCategories}
                placeholder="Type a category and press Enter…"
                variant="category"
              />
            </div>

            <div className="sm:col-span-2">
              <ChipInput
                id="fm-tags"
                label="Tags"
                values={frontmatter.tags}
                onChange={(tags) => onChange({ tags })}
                suggestions={allTags}
                placeholder="Type a tag and press Enter…"
                variant="tag"
              />
            </div>

            <div className="grid gap-1 sm:col-span-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="fm-excerpt">Excerpt</Label>
                <span className="text-[10px] text-muted-foreground">
                  {frontmatter.excerpt.length} chars
                </span>
              </div>
              <Textarea
                id="fm-excerpt"
                rows={2}
                value={frontmatter.excerpt}
                onChange={(e) => onChange({ excerpt: e.target.value })}
                placeholder="Brief summary shown on blog cards…"
              />
            </div>

            <div className="grid gap-1 sm:col-span-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="fm-description">Meta Description (SEO)</Label>
                <span
                  className={cn(
                    'text-[10px]',
                    descLen > 160 ? 'font-medium text-destructive' : 'text-muted-foreground',
                  )}
                >
                  {descLen} / 160 chars
                  {descLen > 160 ? ' (over target)' : descLen >= 110 ? ' (ideal)' : ''}
                </span>
              </div>
              <Textarea
                id="fm-description"
                rows={2}
                value={frontmatter.description}
                onChange={(e) => onChange({ description: e.target.value })}
                placeholder="Search engine snippet description (120–160 characters)…"
              />
              <div className="h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div
                  className={cn('h-full rounded-full transition-all', meterTone)}
                  style={{ width: `${meterPct}%` }}
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <div
                className="rounded-md border border-border bg-card px-3 py-2"
                aria-label="Search engine snippet preview"
              >
                <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Search Preview
                </div>
                <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {displayHost} › blog › {displaySlug}
                </div>
                <div className="truncate text-[13.5px] font-medium text-[#1a0dab] dark:text-[#8ab4f8]">
                  {frontmatter.title || 'Untitled Blog Post'}
                </div>
                <div className="line-clamp-2 text-[11.5px] leading-snug text-muted-foreground">
                  {frontmatter.description ||
                    frontmatter.excerpt ||
                    'Add a meta description to preview how your post appears in search.'}
                </div>
              </div>
            </div>
          </div>

          <details className="mt-3 border-t border-border pt-2">
            <summary className="cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-foreground">
              Custom YAML fields ({extraEntries.length})
            </summary>
            <div className="mt-2 grid gap-1.5">
              {extraEntries.map(([key, value], idx) => (
                <div
                  key={key}
                  className="grid grid-cols-[120px_minmax(0,1fr)_auto] items-center gap-1.5"
                >
                  <Input
                    id={`extra-key-${idx}`}
                    name={`extra-key-${idx}`}
                    className="h-7 font-mono text-[11px]"
                    value={key}
                    readOnly
                    aria-label={`Custom field key ${key}`}
                  />
                  <Input
                    id={`extra-val-${idx}`}
                    name={`extra-val-${idx}`}
                    className="h-7 text-xs"
                    value={typeof value === 'string' ? value : JSON.stringify(value)}
                    onChange={(e) => updateExtraValue(key, e.target.value)}
                    aria-label={`Value for ${key}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Remove field ${key}`}
                    onClick={() => removeExtraKey(key)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              ))}
              <div className="grid grid-cols-[120px_minmax(0,1fr)_auto] items-center gap-1.5">
                <Input
                  id="new-extra-yaml-key"
                  name="new-extra-yaml-key"
                  className="h-7 font-mono text-[11px]"
                  placeholder="fieldName"
                  value={newExtraKey}
                  onChange={(e) => setNewExtraKey(e.target.value)}
                  aria-label="New custom field key"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <Input
                  id="new-extra-yaml-val"
                  name="new-extra-yaml-val"
                  className="h-7 text-xs"
                  placeholder="value"
                  value={newExtraVal}
                  onChange={(e) => setNewExtraVal(e.target.value)}
                  aria-label="New custom field value"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={addExtraField}
                  aria-label="Add custom field"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  Add
                </Button>
              </div>
            </div>
          </details>
        </CollapsibleContent>
      </Collapsible>
    </>
  );
}
