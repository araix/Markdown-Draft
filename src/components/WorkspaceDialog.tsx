import { useEffect, useState, type FormEvent } from 'react';
import { Globe, Trash2 } from 'lucide-react';
import type { Workspace } from '@/types';
import { normalizeRootUrl, resolveArticleImageUrl } from '@/lib/markdown';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface WorkspaceDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  workspace?: Workspace | null;
  canDelete?: boolean;
  onSave: (data: { name: string; rootUrl: string }) => void;
  onDelete?: (workspace: Workspace) => void;
  onClose: () => void;
}

export function WorkspaceDialog({
  open,
  mode,
  workspace,
  canDelete = false,
  onSave,
  onDelete,
  onClose,
}: WorkspaceDialogProps) {
  const [name, setName] = useState('');
  const [rootUrl, setRootUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && workspace) {
      setName(workspace.name);
      setRootUrl(workspace.rootUrl);
    } else {
      setName('');
      setRootUrl('');
    }
    setError('');
  }, [open, mode, workspace]);

  const previewNormalized = normalizeRootUrl(rootUrl);
  const exampleImageUrl = previewNormalized
    ? resolveArticleImageUrl('/images/example.webp', previewNormalized, {})
    : '';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Please enter a workspace name.');
      return;
    }

    const rawUrl = rootUrl.trim();
    if (rawUrl && !normalizeRootUrl(rawUrl)) {
      setError('Enter a valid website domain or URL (e.g. example.com or https://example.com).');
      return;
    }

    onSave({
      name: cleanName,
      rootUrl: rawUrl ? normalizeRootUrl(rawUrl) : '',
    });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === 'create' ? 'Create workspace' : 'Workspace settings'}
          </DialogTitle>
          <DialogDescription>
            Each workspace keeps its own articles and uses the root website URL with{' '}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">https://</code>{' '}
            to load relative images inside Markdown posts.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-3.5 pt-1">
          <div className="grid gap-1.5">
            <Label htmlFor="workspace-name-input">Workspace name</Label>
            <Input
              id="workspace-name-input"
              name="workspaceName"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Example"
              autoFocus
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="workspace-url-input">Root website URL</Label>
            <div className="relative flex items-center">
              <Globe
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="workspace-url-input"
                name="workspaceRootUrl"
                className="pl-8 font-mono text-xs"
                value={rootUrl}
                onChange={(e) => {
                  setRootUrl(e.target.value);
                  if (error) setError('');
                }}
                placeholder="https://example.com"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="workspace-url-hint"
              />
            </div>
            <p
              id="workspace-url-hint"
              className="text-[11px] leading-snug text-muted-foreground"
            >
              Enter a domain or URL—we normalize it to <span className="font-mono">https://</span> automatically.
            </p>
          </div>

          {exampleImageUrl && (
            <div className="rounded-md border border-border bg-muted/60 px-2.5 py-2 text-[11px]">
              <div className="font-medium text-muted-foreground">
                Image resolution preview
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-[11px] text-foreground break-all">
                <span className="text-muted-foreground">/images/example.webp</span>
                <span aria-hidden="true">→</span>
                <span className="underline decoration-border underline-offset-2">
                  {exampleImageUrl}
                </span>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <DialogFooter
            className={
              mode === 'edit' && canDelete && workspace && onDelete
                ? 'justify-between'
                : 'justify-end'
            }
          >
            {mode === 'edit' && canDelete && workspace && onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:bg-danger-bg hover:text-destructive"
                onClick={() => {
                  onClose();
                  onDelete(workspace);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete workspace
              </Button>
            )}
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                {mode === 'create' ? 'Create workspace' : 'Save changes'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
