import { useMemo, useRef, useState, type DragEvent } from 'react';
import {
  Check,
  ChevronsUpDown,
  Copy,
  Download,
  FilePlus2,
  FolderArchive,
  Globe,
  Monitor,
  Moon,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { BlogDocument, ThemePreference, Workspace } from '@/types';
import {
  compareByModifiedDate,
  formatDisplayDate,
  getDocumentModifiedTimestamp,
  getRootHostname,
} from '@/lib/markdown';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface SidebarProps {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  workspaceDocCounts: Record<string, number>;
  documents: BlogDocument[];
  activeDocId: string | null;
  onSelectWorkspace: (id: string) => void;
  onCreateWorkspace: () => void;
  onEditWorkspace: (workspace: Workspace) => void;
  onSelectDoc: (id: string) => void;
  onNewDoc: () => void;
  onDuplicateDoc: (id: string) => void;
  onExportDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  onImportMarkdownFiles: (files: FileList | File[]) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  themePref: ThemePreference;
  systemPref: 'light' | 'dark';
  onChangeTheme: (pref: ThemePreference) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  workspaces,
  activeWorkspace,
  workspaceDocCounts,
  documents,
  activeDocId,
  onSelectWorkspace,
  onCreateWorkspace,
  onEditWorkspace,
  onSelectDoc,
  onNewDoc,
  onDuplicateDoc,
  onExportDoc,
  onDeleteDoc,
  onImportMarkdownFiles,
  onExportBackup,
  onImportBackup,
  themePref,
  systemPref,
  onChangeTheme,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [isDragOver, setIsDragOver] = useState(false);
  const mdInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const allCategories = useMemo(() => {
    const set = new Set<string>();
    for (const doc of documents) {
      for (const cat of doc.frontmatter.categories) {
        if (cat.trim()) set.add(cat.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [documents]);

  const effectiveCategory =
    categoryFilter === 'all' || allCategories.includes(categoryFilter)
      ? categoryFilter
      : 'all';

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = documents.filter((doc) => {
      if (
        effectiveCategory !== 'all' &&
        !doc.frontmatter.categories.includes(effectiveCategory)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        doc.frontmatter.title.toLowerCase().includes(q) ||
        doc.frontmatter.author.toLowerCase().includes(q) ||
        doc.frontmatter.excerpt.toLowerCase().includes(q) ||
        doc.frontmatter.categories.some((c) => c.toLowerCase().includes(q)) ||
        doc.frontmatter.tags.some((t) => t.toLowerCase().includes(q)) ||
        doc.bodyMarkdown.toLowerCase().includes(q)
      );
    });

    return [...list].sort(compareByModifiedDate);
  }, [documents, query, effectiveCategory]);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files?.length) {
      onImportMarkdownFiles(e.dataTransfer.files);
    }
  };

  const activeWsHost = activeWorkspace?.rootUrl
    ? getRootHostname(activeWorkspace.rootUrl)
    : 'No root URL';
  const activeWsInitials = (activeWorkspace?.name || 'W')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <>
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/45 min-[861px]:hidden"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
      )}
      <aside
        aria-label="Workspace and article library"
        className={cn(
          'flex h-full min-w-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground',
          'max-[860px]:fixed max-[860px]:inset-y-0 max-[860px]:left-0 max-[860px]:z-30 max-[860px]:w-[min(284px,86vw)] max-[860px]:shadow-xl max-[860px]:transition-transform max-[860px]:duration-200',
          isMobileOpen ? 'max-[860px]:translate-x-0' : 'max-[860px]:-translate-x-full',
        )}
      >
        {/* Workspace Switcher Header */}
        <div className="flex items-center gap-1.5 border-b border-sidebar-border px-2.5 py-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Switch workspace (current: ${activeWorkspace?.name || 'None'})`}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground">
                  {activeWsInitials}
                </span>
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate text-[13px] font-semibold text-foreground">
                    {activeWorkspace?.name || 'Select workspace'}
                  </span>
                  <span className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                    <Globe className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{activeWsHost}</span>
                  </span>
                </span>
                <ChevronsUpDown
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[244px]">
              <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
              {workspaces.map((ws) => {
                const isCurrent = ws.id === activeWorkspace?.id;
                const host = ws.rootUrl ? getRootHostname(ws.rootUrl) : 'No URL';
                const count = workspaceDocCounts[ws.id] ?? 0;
                const initials = ws.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() || '')
                  .join('');
                return (
                  <DropdownMenuItem
                    key={ws.id}
                    onSelect={() => onSelectWorkspace(ws.id)}
                    className="items-center gap-2 py-1.5"
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded border border-border bg-card text-[10px] font-semibold text-foreground">
                      {initials}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                      <span className="truncate font-medium text-foreground">
                        {ws.name}
                      </span>
                      <span className="truncate font-mono text-[10px] text-muted-foreground">
                        {host}
                      </span>
                    </span>
                    <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                      {count}
                    </Badge>
                    {isCurrent && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
                    )}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
              {activeWorkspace && (
                <DropdownMenuItem onSelect={() => onEditWorkspace(activeWorkspace)}>
                  <Settings className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                  Workspace settings
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={onCreateWorkspace}>
                <Plus className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                Create workspace
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close sidebar"
            onClick={onCloseMobile}
            className="min-[861px]:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Primary actions */}
        <div className="grid grid-cols-[1fr_auto] gap-1.5 px-2.5 pt-2.5 pb-2">
          <Button type="button" size="sm" onClick={onNewDoc} className="w-full">
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            New Post
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Import markdown files"
            title="Import .md files into this workspace"
            onClick={() => mdInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import
          </Button>
          <input
            ref={mdInputRef}
            id="import-markdown-files"
            name="importMarkdownFiles"
            type="file"
            accept=".md,.markdown,text/markdown,text/plain"
            multiple
            className="visually-hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                onImportMarkdownFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col gap-1.5 border-b border-sidebar-border px-2.5 pb-2.5">
          <search>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <label htmlFor="sidebar-search" className="visually-hidden">
                Search posts in workspace
              </label>
              <Input
                id="sidebar-search"
                type="search"
                className="h-7 pl-7 pr-7 text-xs"
                placeholder="Search posts…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  className="absolute right-1 grid h-5 w-5 place-items-center rounded text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </search>

          <div>
            <label htmlFor="category-filter" className="visually-hidden">
              Filter by category
            </label>
            <select
              id="category-filter"
              value={effectiveCategory}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-7 w-full rounded-md border border-border bg-card px-2 text-[11px] text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
            >
              <option value="all">All categories</option>
              {allCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Document List */}
        <div
          className={cn(
            'min-h-0 flex-1 overflow-y-auto px-2 py-2',
            isDragOver && 'bg-accent outline-2 -outline-offset-4 outline-dashed outline-ring',
          )}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
        >
          {filteredDocs.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
              {documents.length === 0
                ? 'No articles in this workspace yet. Create one or drop a .md file.'
                : 'No articles match your filters.'}
            </div>
          ) : (
            <nav aria-label="Workspace articles">
              <ul className="flex flex-col gap-1">
                {filteredDocs.map((doc) => {
                  const isActive = doc.id === activeDocId;
                  const modifiedIso = new Date(getDocumentModifiedTimestamp(doc)).toISOString();
                  return (
                    <li
                      key={doc.id}
                      className={cn(
                        'group relative flex items-start rounded-md border transition-colors',
                        isActive
                          ? 'border-border bg-card shadow-xs'
                          : 'border-transparent hover:bg-sidebar-accent/70',
                      )}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-2 left-0 top-2 w-[2.5px] rounded-r bg-primary"
                        />
                      )}
                      <button
                        type="button"
                        aria-current={isActive ? 'true' : undefined}
                        onClick={() => {
                          onSelectDoc(doc.id);
                          onCloseMobile();
                        }}
                        className="flex min-w-0 flex-1 flex-col items-start gap-1 py-2 pl-2.5 pr-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-md"
                      >
                        <span className="line-clamp-2 w-full text-[12.5px] font-medium leading-snug text-foreground">
                          {doc.frontmatter.title || 'Untitled post'}
                        </span>
                        <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                          Modified{' '}
                          <time dateTime={modifiedIso}>{formatDisplayDate(modifiedIso)}</time>
                        </span>
                      </button>

                      <div className="p-1.5 pl-0">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Actions for ${doc.frontmatter.title || 'Untitled post'}`}
                              className="opacity-65 group-hover:opacity-100 data-[state=open]:opacity-100"
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => onDuplicateDoc(doc.id)}>
                              <Copy className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => onExportDoc(doc.id)}>
                              <Download className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                              Export .md
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => onDeleteDoc(doc.id)}
                              className="text-destructive focus:bg-danger-bg focus:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}

          <div className="mt-2 rounded-md border border-dashed border-border px-2.5 py-2 text-center text-[11px] text-muted-foreground">
            Drop <code className="font-mono text-[10px]">.md</code> files to import
          </div>
        </div>

        {/* Footer */}
        <footer className="flex flex-col gap-2 border-t border-sidebar-border px-2.5 py-2.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
              {documents.length} {documents.length === 1 ? 'post' : 'posts'} in workspace
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onExportBackup}
              title="Export all workspaces and posts as JSON backup"
            >
              <FolderArchive className="h-3 w-3" aria-hidden="true" />
              Backup
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => backupInputRef.current?.click()}
              title="Restore workspaces and posts from JSON backup"
            >
              <Upload className="h-3 w-3" aria-hidden="true" />
              Restore
            </Button>
            <input
              ref={backupInputRef}
              id="import-json-backup"
              name="importJsonBackup"
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportBackup(file);
                  e.target.value = '';
                }
              }}
            />
          </div>

          <div
            role="group"
            aria-label="Color theme"
            className="grid grid-cols-3 gap-0.5 rounded-md border border-border bg-muted p-0.5"
          >
            {(
              [
                { id: 'system', label: 'Auto', icon: Monitor, title: `Follow system theme (${systemPref})` },
                { id: 'light', label: 'Light', icon: Sun, title: 'Light theme' },
                { id: 'dark', label: 'Dark', icon: Moon, title: 'Dark theme' },
              ] as const
            ).map(({ id, label, icon: Icon, title }) => {
              const active = themePref === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={title}
                  aria-pressed={active}
                  onClick={() => onChangeTheme(id)}
                  className={cn(
                    'inline-flex h-6 items-center justify-center gap-1 rounded-sm text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>
        </footer>
      </aside>
    </>
  );
}
