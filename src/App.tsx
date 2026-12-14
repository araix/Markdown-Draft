import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Columns2,
  Copy,
  Download,
  Eye,
  FilePlus2,
  Globe,
  Loader2,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
} from 'lucide-react';
import type {
  BlogDocument,
  BlogFrontmatter,
  ToastItem,
  ViewMode,
  Workspace,
} from '@/types';
import {
  compareByModifiedDate,
  countWords,
  createEmptyFrontmatter,
  getRootHostname,
  normalizeRootUrl,
  parseMarkdownDocument,
  readingTimeMinutes,
  serializeMarkdownDocument,
  slugify,
} from '@/lib/markdown';
import { createSeedWorkspace } from '@/lib/seedPosts';
import {
  deleteDocumentById,
  deleteLocalImage,
  deleteWorkspaceById,
  loadActiveDocumentId,
  loadActiveWorkspaceId,
  loadAllDocuments,
  loadAllLocalImages,
  loadAllWorkspaces,
  saveActiveDocumentId,
  saveActiveWorkspaceId,
  saveAllDocuments,
  saveAllWorkspaces,
  saveDocument,
  saveLocalImage,
  saveWorkspace,
} from '@/lib/storage';
import { cn } from '@/lib/utils';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sidebar } from '@/components/Sidebar';
import { MetadataPanel } from '@/components/MetadataPanel';
import { RichEditor } from '@/components/RichEditor';
import { MarkdownSourceEditor } from '@/components/MarkdownSourceEditor';
import { ArticlePreview } from '@/components/ArticlePreview';
import { ConfirmDeleteDialog } from '@/components/Dialogs';
import { WorkspaceDialog } from '@/components/WorkspaceDialog';
import { ToastRegion } from '@/components/ToastRegion';

type SaveState = 'saved' | 'saving' | 'error';

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const { preference: themePref, setPreference: setThemePref, systemPref } = useTheme();
  const [hydrated, setHydrated] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<BlogDocument[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [localImages, setLocalImages] = useState<Record<string, string>>({});
  const [viewMode, setViewMode] = useState<ViewMode>('visual');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 860 : false,
  );
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<number>(Date.now());
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleteWorkspaceTarget, setDeleteWorkspaceTarget] = useState<Workspace | null>(null);
  const [wsDialogOpen, setWsDialogOpen] = useState(false);
  const [wsDialogMode, setWsDialogMode] = useState<'create' | 'edit'>('create');
  const [wsDialogTarget, setWsDialogTarget] = useState<Workspace | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const saveTimerRef = useRef<number | null>(null);
  const pendingDocRef = useRef<BlogDocument | null>(null);
  const deletedCacheRef = useRef<{ doc: BlogDocument; prevActiveId: string | null } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const notify = useCallback(
    (
      message: string,
      tone: 'info' | 'success' | 'error' = 'info',
      action?: { label: string; onClick: () => void },
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          message,
          tone,
          actionLabel: action?.label,
          onAction: action?.onClick,
        },
      ]);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load workspaces, documents (migrating legacy v1 posts cleanly), and local image previews.
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [loadedWorkspaces, loadedDocs, loadedImgs] = await Promise.all([
        loadAllWorkspaces(),
        loadAllDocuments(),
        loadAllLocalImages(),
      ]);
      if (cancelled) return;

      let wsList = loadedWorkspaces;
      let docs = loadedDocs;
      let needsSaveDocs = false;

      if (wsList.length === 0) {
        const seedWs = createSeedWorkspace();
        wsList = [seedWs];
        await saveAllWorkspaces(wsList);
      }

      const defaultWsId = wsList[0].id;
      const wsIds = new Set(wsList.map((w) => w.id));
      docs = docs.map((d) => {
        if (!d.workspaceId || !wsIds.has(d.workspaceId)) {
          needsSaveDocs = true;
          return { ...d, workspaceId: defaultWsId };
        }
        return d;
      });

      if (needsSaveDocs) {
        await saveAllDocuments(docs);
      }

      wsList.sort((a, b) => b.updatedAt - a.updatedAt);
      docs.sort(compareByModifiedDate);

      const savedWsId = loadActiveWorkspaceId();
      const activeWs = wsList.find((w) => w.id === savedWsId) ?? wsList[0] ?? null;

      const wsDocs = activeWs
        ? docs.filter((d) => d.workspaceId === activeWs.id)
        : [];
      const savedDocId = loadActiveDocumentId();
      const matchedDoc = wsDocs.find((d) => d.id === savedDocId) ?? wsDocs[0] ?? null;

      setWorkspaces(wsList);
      setActiveWorkspaceId(activeWs?.id ?? null);
      setDocuments(docs);
      setLocalImages(loadedImgs);
      setActiveDocId(matchedDoc?.id ?? null);
      if (matchedDoc) setLastSavedAt(matchedDoc.updatedAt);
      setHydrated(true);
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  );

  const workspaceDocCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of documents) {
      counts[d.workspaceId] = (counts[d.workspaceId] ?? 0) + 1;
    }
    return counts;
  }, [documents]);

  const workspaceDocs = useMemo(
    () =>
      activeWorkspaceId
        ? documents.filter((d) => d.workspaceId === activeWorkspaceId)
        : [],
    [documents, activeWorkspaceId],
  );

  const activeDoc = useMemo(
    () => workspaceDocs.find((d) => d.id === activeDocId) ?? null,
    [workspaceDocs, activeDocId],
  );

  const allCategories = useMemo(() => {
    const set = new Set<string>();
    for (const d of workspaceDocs) {
      for (const c of d.frontmatter.categories) {
        if (c.trim()) set.add(c.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [workspaceDocs]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const d of workspaceDocs) {
      for (const t of d.frontmatter.tags) {
        if (t.trim()) set.add(t.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [workspaceDocs]);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const doc = pendingDocRef.current;
    if (!doc) return;
    pendingDocRef.current = null;
    try {
      await saveDocument(doc);
      setSaveState('saved');
      setLastSavedAt(Date.now());
    } catch {
      setSaveState('error');
      notify('Could not save to browser storage.', 'error');
    }
  }, [notify]);

  const scheduleSave = useCallback(
    (doc: BlogDocument) => {
      pendingDocRef.current = doc;
      setSaveState('saving');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void flushPendingSave();
      }, 350);
    },
    [flushPendingSave],
  );

  useEffect(() => {
    const onBeforeUnload = () => {
      if (pendingDocRef.current) {
        void saveDocument(pendingDocRef.current);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (pendingDocRef.current) {
          void flushPendingSave().then(() => {
            notify('Saved in browser storage.', 'success');
          });
        } else {
          notify('All changes are already saved.', 'info');
        }
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [flushPendingSave, notify]);

  /* ========================= Workspace Actions ========================= */

  const handleSelectWorkspace = useCallback(
    (id: string) => {
      if (id === activeWorkspaceId) return;
      void flushPendingSave();
      setActiveWorkspaceId(id);
      saveActiveWorkspaceId(id);
      const nextDocs = documents
        .filter((d) => d.workspaceId === id)
        .sort(compareByModifiedDate);
      const firstId = nextDocs[0]?.id ?? null;
      setActiveDocId(firstId);
      saveActiveDocumentId(firstId);
      setMobileSidebarOpen(false);
    },
    [activeWorkspaceId, documents, flushPendingSave],
  );

  const openCreateWorkspace = () => {
    setWsDialogMode('create');
    setWsDialogTarget(null);
    setWsDialogOpen(true);
  };

  const openEditWorkspace = (ws: Workspace) => {
    setWsDialogMode('edit');
    setWsDialogTarget(ws);
    setWsDialogOpen(true);
  };

  const handleSaveWorkspace = (data: { name: string; rootUrl: string }) => {
    const now = Date.now();
    if (wsDialogMode === 'create') {
      void flushPendingSave();
      const ws: Workspace = {
        id: makeId('ws'),
        name: data.name,
        rootUrl: normalizeRootUrl(data.rootUrl),
        createdAt: now,
        updatedAt: now,
      };
      setWorkspaces((prev) => [ws, ...prev]);
      void saveWorkspace(ws);
      setActiveWorkspaceId(ws.id);
      saveActiveWorkspaceId(ws.id);
      setActiveDocId(null);
      saveActiveDocumentId(null);
      setMobileSidebarOpen(false);
      notify(`Created workspace "${ws.name}".`, 'success');
    } else if (wsDialogTarget) {
      const updated: Workspace = {
        ...wsDialogTarget,
        name: data.name,
        rootUrl: normalizeRootUrl(data.rootUrl),
        updatedAt: now,
      };
      setWorkspaces((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
      void saveWorkspace(updated);
      notify(`Updated workspace "${updated.name}".`, 'success');
    }
  };

  const confirmDeleteWorkspace = () => {
    if (!deleteWorkspaceTarget || workspaces.length <= 1) {
      setDeleteWorkspaceTarget(null);
      return;
    }
    const target = deleteWorkspaceTarget;
    setDeleteWorkspaceTarget(null);

    const docsToDelete = documents.filter((d) => d.workspaceId === target.id);
    const remainingDocs = documents.filter((d) => d.workspaceId !== target.id);
    const remainingWs = workspaces.filter((w) => w.id !== target.id);

    setWorkspaces(remainingWs);
    setDocuments(remainingDocs);
    void deleteWorkspaceById(target.id);
    for (const d of docsToDelete) {
      void deleteDocumentById(d.id);
    }

    if (activeWorkspaceId === target.id) {
      const nextWs = remainingWs[0] ?? null;
      setActiveWorkspaceId(nextWs?.id ?? null);
      saveActiveWorkspaceId(nextWs?.id ?? null);
      const nextDoc = nextWs
        ? remainingDocs.find((d) => d.workspaceId === nextWs.id) ?? null
        : null;
      setActiveDocId(nextDoc?.id ?? null);
      saveActiveDocumentId(nextDoc?.id ?? null);
    }

    notify(`Deleted workspace "${target.name}".`, 'info');
  };

  /* ========================= Document Actions ========================= */

  const selectDoc = useCallback(
    (id: string) => {
      if (id === activeDocId) return;
      void flushPendingSave();
      setActiveDocId(id);
      saveActiveDocumentId(id);
    },
    [activeDocId, flushPendingSave],
  );

  const updateActiveDoc = useCallback(
    (updater: (doc: BlogDocument) => BlogDocument) => {
      if (!activeDocId) return;
      setDocuments((prev) =>
        prev.map((doc) => {
          if (doc.id !== activeDocId) return doc;
          const next = updater({ ...doc, updatedAt: Date.now() });
          scheduleSave(next);
          return next;
        }),
      );
    },
    [activeDocId, scheduleSave],
  );

  const handleFrontmatterChange = useCallback(
    (patch: Partial<BlogFrontmatter>) => {
      updateActiveDoc((doc) => ({
        ...doc,
        frontmatter: { ...doc.frontmatter, ...patch },
      }));
    },
    [updateActiveDoc],
  );

  const handleBodyMarkdownChange = useCallback(
    (nextMarkdown: string) => {
      updateActiveDoc((doc) => ({
        ...doc,
        bodyMarkdown: nextMarkdown,
      }));
    },
    [updateActiveDoc],
  );

  const handleApplyParsed = useCallback(
    (frontmatter: BlogFrontmatter, bodyMarkdown: string) => {
      updateActiveDoc((doc) => ({
        ...doc,
        frontmatter,
        bodyMarkdown,
      }));
    },
    [updateActiveDoc],
  );

  const handleNewDoc = () => {
    if (!activeWorkspaceId) {
      openCreateWorkspace();
      return;
    }
    void flushPendingSave();
    const defaultAuthor = activeDoc?.frontmatter.author || 'Araix Rand';
    const now = Date.now();
    const newDoc: BlogDocument = {
      id: makeId('post'),
      workspaceId: activeWorkspaceId,
      filename: 'untitled-post.md',
      frontmatter: {
        ...createEmptyFrontmatter(defaultAuthor),
        title: 'Untitled Blog Post',
      },
      bodyMarkdown:
        'Start writing your new blog post here.\n\n## First Section\n\nAdd headings, lists, links, and formatting visually.',
      createdAt: now,
      updatedAt: now,
    };
    setDocuments((prev) => [newDoc, ...prev]);
    setActiveDocId(newDoc.id);
    saveActiveDocumentId(newDoc.id);
    void saveDocument(newDoc);
    setViewMode('visual');
    setMobileSidebarOpen(false);
    notify('Created a new draft post.', 'success');
  };

  const handleDuplicateDoc = (id: string) => {
    const source = documents.find((d) => d.id === id);
    if (!source) return;
    const now = Date.now();
    const copyTitle = `${source.frontmatter.title || 'Untitled'} (Copy)`;
    const dup: BlogDocument = {
      id: makeId('post'),
      workspaceId: source.workspaceId,
      filename: `${slugify(copyTitle)}.md`,
      frontmatter: {
        ...source.frontmatter,
        title: copyTitle,
        categories: [...source.frontmatter.categories],
        tags: [...source.frontmatter.tags],
        extra: { ...source.frontmatter.extra },
        modDate: new Date().toISOString(),
      },
      bodyMarkdown: source.bodyMarkdown,
      createdAt: now,
      updatedAt: now,
    };
    setDocuments((prev) => [dup, ...prev]);
    setActiveDocId(dup.id);
    saveActiveDocumentId(dup.id);
    void saveDocument(dup);
    notify('Duplicated post.', 'success');
  };

  const handleExportDoc = (id?: string) => {
    const target = id ? documents.find((d) => d.id === id) : activeDoc;
    if (!target) return;
    const markdown = serializeMarkdownDocument(target.frontmatter, target.bodyMarkdown);
    const rawName = target.filename.trim() || `${slugify(target.frontmatter.title)}.md`;
    const finalName = /\.(md|markdown)$/i.test(rawName) ? rawName : `${rawName}.md`;
    downloadFile(markdown, finalName, 'text/markdown;charset=utf-8');
    notify(`Exported ${finalName}.`, 'success');
  };

  const handleCopyFullMarkdown = async () => {
    if (!activeDoc) return;
    const markdown = serializeMarkdownDocument(activeDoc.frontmatter, activeDoc.bodyMarkdown);
    try {
      await navigator.clipboard.writeText(markdown);
      notify('Copied full Markdown with frontmatter.', 'success');
    } catch {
      notify('Clipboard access denied. Try Export .md instead.', 'error');
    }
  };

  const confirmDeleteDoc = useCallback(() => {
    if (!deleteTargetId) return;
    const target = documents.find((d) => d.id === deleteTargetId);
    setDeleteTargetId(null);
    if (!target) return;

    deletedCacheRef.current = { doc: target, prevActiveId: activeDocId };
    const remaining = documents.filter((d) => d.id !== target.id);
    setDocuments(remaining);
    void deleteDocumentById(target.id);

    if (activeDocId === target.id) {
      const next = remaining.find((d) => d.workspaceId === activeWorkspaceId)?.id ?? null;
      setActiveDocId(next);
      saveActiveDocumentId(next);
    }

    notify(`Deleted "${target.frontmatter.title || 'Untitled post'}".`, 'info', {
      label: 'Undo',
      onClick: () => {
        const cached = deletedCacheRef.current;
        if (!cached) return;
        deletedCacheRef.current = null;
        setDocuments((prev) => [cached.doc, ...prev]);
        setActiveWorkspaceId(cached.doc.workspaceId);
        saveActiveWorkspaceId(cached.doc.workspaceId);
        setActiveDocId(cached.doc.id);
        saveActiveDocumentId(cached.doc.id);
        void saveDocument(cached.doc);
      },
    });
  }, [deleteTargetId, documents, activeDocId, activeWorkspaceId, notify]);

  const handleImportMarkdownFiles = async (files: FileList | File[]) => {
    if (!activeWorkspaceId) return;
    const fileArray = Array.from(files);
    const imported: BlogDocument[] = [];

    for (const file of fileArray) {
      const text = await file.text();
      const parsed = parseMarkdownDocument(text);
      const now = Date.now();
      const titleFromFile = file.name.replace(/\.(md|markdown|txt)$/i, '').replace(/[-_]+/g, ' ');
      const fm = {
        ...parsed.frontmatter,
        title: parsed.frontmatter.title || titleFromFile,
        modDate: parsed.frontmatter.modDate || new Date().toISOString(),
        pubDate: parsed.frontmatter.pubDate || new Date().toISOString(),
      };
      imported.push({
        id: makeId('post'),
        workspaceId: activeWorkspaceId,
        filename: /\.(md|markdown)$/i.test(file.name) ? file.name : `${slugify(fm.title)}.md`,
        frontmatter: fm,
        bodyMarkdown: parsed.bodyMarkdown,
        createdAt: now,
        updatedAt: now,
      });
      if (parsed.yamlError) {
        notify(`Imported "${file.name}", but YAML frontmatter had an issue.`, 'error');
      }
    }

    if (imported.length === 0) return;

    await flushPendingSave();
    setDocuments((prev) => [...imported, ...prev]);
    setActiveDocId(imported[0].id);
    saveActiveDocumentId(imported[0].id);
    for (const doc of imported) {
      void saveDocument(doc);
    }
    notify(
      imported.length === 1
        ? `Imported "${imported[0].frontmatter.title}".`
        : `Imported ${imported.length} Markdown posts.`,
      'success',
    );
  };

  const handleExportBackup = () => {
    const payload = JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        workspaces,
        documents,
      },
      null,
      2,
    );
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(payload, `markdown-draft-backup-${stamp}.json`, 'application/json');
    notify(`Backed up ${workspaces.length} workspaces & ${documents.length} posts.`, 'success');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        workspaces?: Workspace[];
        documents?: BlogDocument[];
      };
      if (!Array.isArray(parsed.documents)) {
        notify('Invalid backup file format.', 'error');
        return;
      }

      const nextWsList = [...workspaces];
      const wsIdMap = new Map<string, string>();
      const existingWsIds = new Set(workspaces.map((w) => w.id));

      if (Array.isArray(parsed.workspaces)) {
        for (const ws of parsed.workspaces) {
          if (!ws || !ws.name) continue;
          const nextId = existingWsIds.has(ws.id) ? makeId('ws') : ws.id || makeId('ws');
          wsIdMap.set(ws.id, nextId);
          nextWsList.unshift({
            ...ws,
            id: nextId,
            rootUrl: normalizeRootUrl(ws.rootUrl || ''),
            createdAt: ws.createdAt || Date.now(),
            updatedAt: ws.updatedAt || Date.now(),
          });
        }
      }

      const fallbackWsId = activeWorkspaceId || nextWsList[0]?.id;
      const existingDocIds = new Set(documents.map((d) => d.id));
      const mergedDocs = [...documents];
      let addedCount = 0;

      for (const item of parsed.documents) {
        if (!item || typeof item !== 'object' || !item.frontmatter) continue;
        const mappedWs =
          (item.workspaceId && wsIdMap.get(item.workspaceId)) || fallbackWsId || '';
        const docId = existingDocIds.has(item.id) ? makeId('post') : item.id || makeId('post');
        mergedDocs.unshift({
          ...item,
          id: docId,
          workspaceId: mappedWs,
          updatedAt: item.updatedAt || Date.now(),
          createdAt: item.createdAt || Date.now(),
        });
        addedCount += 1;
      }

      setWorkspaces(nextWsList);
      setDocuments(mergedDocs);
      await saveAllWorkspaces(nextWsList);
      await saveAllDocuments(mergedDocs);
      notify(`Restored ${addedCount} posts from backup.`, 'success');
    } catch {
      notify('Could not read JSON backup file.', 'error');
    }
  };

  const handleAttachLocalImage = useCallback(
    async (pathKey: string, dataUrl: string) => {
      try {
        await saveLocalImage(pathKey, dataUrl);
        setLocalImages((prev) => ({ ...prev, [pathKey]: dataUrl }));
        notify('Saved local image preview in browser (Markdown path unchanged).', 'success');
      } catch (err) {
        notify(
          err instanceof Error ? err.message : 'Failed to save image in browser storage.',
          'error',
        );
      }
    },
    [notify],
  );

  const handleRemoveLocalImage = useCallback(
    async (pathKey: string) => {
      await deleteLocalImage(pathKey);
      setLocalImages((prev) => {
        const next = { ...prev };
        delete next[pathKey];
        return next;
      });
      notify('Cleared local image preview.', 'info');
    },
    [notify],
  );

  const deleteTargetDoc = deleteTargetId
    ? documents.find((d) => d.id === deleteTargetId) ?? null
    : null;

  const activeWordCount = activeDoc ? countWords(activeDoc.bodyMarkdown) : 0;
  const activeReadMinutes = readingTimeMinutes(activeWordCount);
  const activeCharCount = activeDoc ? activeDoc.bodyMarkdown.length : 0;
  const workspaceRootUrl = activeWorkspace?.rootUrl || '';
  const workspaceHost = getRootHostname(workspaceRootUrl);

  return (
    <div
      className={cn(
        'grid h-full w-full overflow-hidden transition-[grid-template-columns] duration-200',
        sidebarCollapsed
          ? 'grid-cols-[0_minmax(0,1fr)]'
          : 'grid-cols-[264px_minmax(0,1fr)]',
        'max-[860px]:grid-cols-[minmax(0,1fr)]',
      )}
    >
      <Sidebar
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        workspaceDocCounts={workspaceDocCounts}
        documents={workspaceDocs}
        activeDocId={activeDocId}
        onSelectWorkspace={handleSelectWorkspace}
        onCreateWorkspace={openCreateWorkspace}
        onEditWorkspace={openEditWorkspace}
        onSelectDoc={selectDoc}
        onNewDoc={handleNewDoc}
        onDuplicateDoc={handleDuplicateDoc}
        onExportDoc={handleExportDoc}
        onDeleteDoc={(id) => setDeleteTargetId(id)}
        onImportMarkdownFiles={handleImportMarkdownFiles}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        themePref={themePref}
        systemPref={systemPref}
        onChangeTheme={setThemePref}
        isMobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <main className="flex h-full min-w-0 flex-col overflow-hidden bg-background">
        <Tabs
          value={viewMode}
          onValueChange={(val) => setViewMode(val as ViewMode)}
          className="flex h-full min-h-0 flex-col"
        >
          {/* Compact Topbar */}
          <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={
                  isMobileViewport
                    ? mobileSidebarOpen
                      ? 'Close sidebar'
                      : 'Open sidebar'
                    : sidebarCollapsed
                      ? 'Show sidebar'
                      : 'Hide sidebar'
                }
                title={
                  isMobileViewport
                    ? mobileSidebarOpen
                      ? 'Close sidebar'
                      : 'Open sidebar'
                    : sidebarCollapsed
                      ? 'Show sidebar'
                      : 'Hide sidebar'
                }
                onClick={() => {
                  if (isMobileViewport) {
                    setMobileSidebarOpen((v) => !v);
                  } else {
                    setSidebarCollapsed((v) => !v);
                  }
                }}
              >
                {(isMobileViewport ? !mobileSidebarOpen : sidebarCollapsed) ? (
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>

              {activeDoc && (
                <>
                  <label htmlFor="doc-filename-input" className="visually-hidden">
                    Export filename
                  </label>
                  <input
                    id="doc-filename-input"
                    type="text"
                    value={activeDoc.filename}
                    onChange={(e) =>
                      updateActiveDoc((doc) => ({ ...doc, filename: e.target.value }))
                    }
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="field-auto hidden h-7 min-w-[96px] max-w-[260px] rounded-md border border-transparent bg-transparent px-1.5 font-mono text-xs text-muted-foreground outline-none hover:border-border hover:bg-muted focus-visible:border-ring focus-visible:bg-card focus-visible:text-foreground min-[861px]:block"
                  />

                  <Badge
                    variant={
                      saveState === 'error'
                        ? 'destructive'
                        : saveState === 'saving'
                          ? 'warning'
                          : 'success'
                    }
                    role="status"
                    aria-live="polite"
                    title={
                      saveState === 'saved'
                        ? `Last saved at ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                        : undefined
                    }
                    className="shrink-0"
                  >
                    {saveState === 'saving' && (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        Saving
                      </>
                    )}
                    {saveState === 'saved' && (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Saved
                      </>
                    )}
                    {saveState === 'error' && (
                      <>
                        <AlertCircle className="h-3 w-3" aria-hidden="true" />
                        Error
                      </>
                    )}
                  </Badge>
                </>
              )}
            </div>

            {activeDoc && (
              <div className="flex shrink-0 items-center gap-1">
                <TabsList aria-label="Editor view mode" className="shrink-0">
                  <TabsTrigger value="visual" aria-label="Visual">
                    <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Visual</span>
                  </TabsTrigger>
                  <TabsTrigger value="split" aria-label="Split" className="hidden lg:inline-flex">
                    <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Split</span>
                  </TabsTrigger>
                  <TabsTrigger value="markdown" aria-label="Markdown">
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Markdown</span>
                  </TabsTrigger>
                  <TabsTrigger value="preview" aria-label="Preview">
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Preview</span>
                  </TabsTrigger>
                </TabsList>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="More document actions"
                      title="More actions"
                    >
                      <MoreVertical className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={handleCopyFullMarkdown}>
                      <Copy className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      Copy full Markdown
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => handleExportDoc(activeDoc.id)}>
                      <Download className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      Export .md
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </header>

          {/* Main Content Area */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {!hydrated ? (
              <div className="grid flex-1 place-items-center p-6 text-sm text-muted-foreground">
                Loading workspaces…
              </div>
            ) : !activeDoc ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                <div className="grid h-10 w-10 place-items-center rounded-lg border border-border bg-card text-muted-foreground shadow-xs">
                  <Globe className="h-5 w-5" aria-hidden="true" />
                </div>
                <h1 className="text-lg font-semibold tracking-tight text-foreground">
                  {activeWorkspace
                    ? `${activeWorkspace.name} is empty`
                    : 'No workspace selected'}
                </h1>
                <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                  {workspaceHost
                    ? `Relative images in this workspace automatically load from https://${workspaceHost}.`
                    : 'Add your first article or import existing Markdown files into this workspace.'}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Button type="button" size="sm" onClick={handleNewDoc}>
                    <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                    New Post
                  </Button>
                  {activeWorkspace && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditWorkspace(activeWorkspace)}
                    >
                      Workspace settings
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <TabsContent value="visual" className="overflow-hidden">
                  <h1 className="visually-hidden">
                    {activeDoc.frontmatter.title || 'Untitled Blog Post'}
                  </h1>
                  <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-16 max-sm:px-2">
                    <div className="mx-auto mt-4 max-w-[800px] overflow-clip rounded-lg border border-border bg-card shadow-xs">
                      <MetadataPanel
                        frontmatter={activeDoc.frontmatter}
                        onChange={handleFrontmatterChange}
                        allCategories={allCategories}
                        allTags={allTags}
                        workspaceRootUrl={workspaceRootUrl}
                        onEditWorkspace={() =>
                          activeWorkspace && openEditWorkspace(activeWorkspace)
                        }
                        localImages={localImages}
                        onAttachLocalImage={handleAttachLocalImage}
                        onRemoveLocalImage={handleRemoveLocalImage}
                        filename={activeDoc.filename}
                      />
                      <RichEditor
                        docId={activeDoc.id}
                        bodyMarkdown={activeDoc.bodyMarkdown}
                        onChangeMarkdown={handleBodyMarkdownChange}
                        workspaceRootUrl={workspaceRootUrl}
                        localImages={localImages}
                        onAttachLocalImage={handleAttachLocalImage}
                        onNotify={notify}
                      />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 border-t border-border bg-card px-4 py-1.5 text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      {activeWordCount} {activeWordCount === 1 ? 'word' : 'words'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeCharCount.toLocaleString()} {activeCharCount === 1 ? 'char' : 'chars'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeReadMinutes} min read</span>
                  </div>
                </TabsContent>

                <TabsContent value="split" className="overflow-hidden">
                  <div className="grid h-full min-h-0 grid-cols-2 overflow-hidden max-[1024px]:grid-cols-1">
                    <MarkdownSourceEditor
                      paneId="split"
                      docId={activeDoc.id}
                      frontmatter={activeDoc.frontmatter}
                      bodyMarkdown={activeDoc.bodyMarkdown}
                      onApplyParsed={handleApplyParsed}
                      onNotify={notify}
                    />
                    <ArticlePreview
                      docId={activeDoc.id}
                      frontmatter={activeDoc.frontmatter}
                      bodyMarkdown={activeDoc.bodyMarkdown}
                      workspaceRootUrl={workspaceRootUrl}
                      localImages={localImages}
                      filename={activeDoc.filename}
                    />
                  </div>
                </TabsContent>

                <TabsContent value="markdown" className="overflow-hidden">
                  <MarkdownSourceEditor
                    paneId="standalone"
                    docId={activeDoc.id}
                    frontmatter={activeDoc.frontmatter}
                    bodyMarkdown={activeDoc.bodyMarkdown}
                    onApplyParsed={handleApplyParsed}
                    onNotify={notify}
                    standalone
                  />
                </TabsContent>

                <TabsContent value="preview" className="overflow-hidden">
                  <ArticlePreview
                    docId={activeDoc.id}
                    frontmatter={activeDoc.frontmatter}
                    bodyMarkdown={activeDoc.bodyMarkdown}
                    workspaceRootUrl={workspaceRootUrl}
                    localImages={localImages}
                    filename={activeDoc.filename}
                  />
                </TabsContent>
              </>
            )}
          </div>
        </Tabs>
      </main>

      <WorkspaceDialog
        open={wsDialogOpen}
        mode={wsDialogMode}
        workspace={wsDialogTarget}
        canDelete={workspaces.length > 1}
        onSave={handleSaveWorkspace}
        onDelete={(ws) => setDeleteWorkspaceTarget(ws)}
        onClose={() => setWsDialogOpen(false)}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleteTargetDoc)}
        title="Delete article?"
        docTitle={deleteTargetDoc?.frontmatter.title || ''}
        confirmLabel="Delete article"
        onConfirm={confirmDeleteDoc}
        onCancel={() => setDeleteTargetId(null)}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleteWorkspaceTarget)}
        title="Delete workspace?"
        description={
          deleteWorkspaceTarget
            ? `This will permanently delete "${deleteWorkspaceTarget.name}" and its ${workspaceDocCounts[deleteWorkspaceTarget.id] ?? 0} article(s) from browser storage.`
            : undefined
        }
        confirmLabel="Delete workspace"
        onConfirm={confirmDeleteWorkspace}
        onCancel={() => setDeleteWorkspaceTarget(null)}
      />

      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
