import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Upload } from 'lucide-react';
import { isValidSafeUrl, resolveArticleImageUrl } from '@/lib/markdown';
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

interface ConfirmDeleteDialogProps {
  open: boolean;
  title?: string;
  description?: string;
  confirmLabel?: string;
  docTitle?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteDialog({
  open,
  title = 'Delete article?',
  description,
  confirmLabel = 'Delete',
  docTitle,
  onConfirm,
  onCancel,
}: ConfirmDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description ?? (
              <>
                Are you sure you want to delete{' '}
                <strong className="font-semibold text-foreground">
                  {docTitle || 'Untitled post'}
                </strong>
                ? You can undo right after deleting.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={onCancel} autoFocus>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface LinkDialogProps {
  open: boolean;
  initialUrl: string;
  initialText: string;
  hasExistingLink: boolean;
  onSave: (url: string, text: string) => void;
  onRemove: () => void;
  onClose: () => void;
}

export function LinkDialog({
  open,
  initialUrl,
  initialText,
  hasExistingLink,
  onSave,
  onRemove,
  onClose,
}: LinkDialogProps) {
  const [url, setUrl] = useState(initialUrl);
  const [text, setText] = useState(initialText);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setUrl(initialUrl);
      setText(initialText);
      setError('');
    }
  }, [open, initialUrl, initialText]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError('Please enter a link URL.');
      return;
    }
    const candidate =
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('mailto:') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('./') ||
      trimmed.startsWith('../') ||
      trimmed.startsWith('#')
        ? trimmed
        : `https://${trimmed}`;

    if (!isValidSafeUrl(candidate)) {
      setError('Enter a valid http, https, mailto, or relative path URL.');
      return;
    }
    onSave(candidate, text.trim());
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{hasExistingLink ? 'Edit link' : 'Insert link'}</DialogTitle>
          <DialogDescription>
            Add an external URL, email link, or relative path.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-3 pt-1">
          <div className="grid gap-1.5">
            <Label htmlFor="link-url-input">URL</Label>
            <Input
              id="link-url-input"
              type="text"
              className="font-mono text-xs"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError('');
              }}
              placeholder="https://example.com"
              autoComplete="url"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="link-text-input">Link text (optional)</Label>
            <Input
              id="link-text-input"
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="example.com"
            />
          </div>
          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}
          <DialogFooter className={hasExistingLink ? 'justify-between' : 'justify-end'}>
            {hasExistingLink && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:bg-danger-bg hover:text-destructive"
                onClick={() => {
                  onRemove();
                  onClose();
                }}
              >
                Remove link
              </Button>
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                {hasExistingLink ? 'Update link' : 'Insert link'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface ImageDialogProps {
  open: boolean;
  workspaceRootUrl: string;
  onInsert: (src: string, alt: string, localPreviewDataUrl?: string) => void;
  onClose: () => void;
}

export function ImageDialog({
  open,
  workspaceRootUrl,
  onInsert,
  onClose,
}: ImageDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState('');
  const [alt, setAlt] = useState('');
  const [localDataUrl, setLocalDataUrl] = useState<string | null>(null);
  const [embedDirectly, setEmbedDirectly] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setSrc('');
      setAlt('');
      setLocalDataUrl(null);
      setEmbedDirectly(false);
      setError('');
    }
  }, [open]);

  const resolvedPreview =
    src.trim() && !localDataUrl && workspaceRootUrl
      ? resolveArticleImageUrl(src.trim(), workspaceRootUrl, {})
      : '';

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, WebP, GIF, AVIF).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setLocalDataUrl(dataUrl);
      if (!src.trim()) {
        const cleanName = file.name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
        setSrc(`/images/${cleanName}`);
      }
      if (!alt.trim()) {
        setAlt(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
      }
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = src.trim();
    if (!trimmed && !localDataUrl) {
      setError('Enter an image URL/path or upload an image file.');
      return;
    }
    const finalSrc =
      embedDirectly && localDataUrl ? localDataUrl : trimmed || localDataUrl || '';
    if (!isValidSafeUrl(finalSrc)) {
      setError('Enter a valid https:// URL, relative /images/... path, or image file.');
      return;
    }
    onInsert(finalSrc, alt.trim(), !embedDirectly && localDataUrl ? localDataUrl : undefined);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Insert image</DialogTitle>
          <DialogDescription>
            Relative paths automatically load from your workspace root URL with{' '}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">https://</code>.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-3 pt-1">
          <div className="grid gap-1.5">
            <Label htmlFor="image-src-input">Image path or URL</Label>
            <Input
              id="image-src-input"
              type="text"
              className="font-mono text-xs"
              value={src}
              onChange={(e) => {
                setSrc(e.target.value);
                if (error) setError('');
              }}
              placeholder="/images/barcode-diagram.webp"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
            />
            {resolvedPreview && resolvedPreview !== src.trim() && (
              <p className="font-mono text-[11px] text-muted-foreground break-all">
                Loads from: {resolvedPreview}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="image-alt-input">Alt text</Label>
            <Input
              id="image-alt-input"
              type="text"
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              placeholder="Diagram of an EAN-13 Bookland barcode"
            />
          </div>

          <div className="grid gap-2">
            <input
              ref={fileRef}
              id="image-dialog-file"
              name="imageDialogFile"
              type="file"
              accept="image/*"
              className="visually-hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {localDataUrl ? 'Change local preview' : 'Upload local image for preview'}
            </Button>
            {localDataUrl && (
              <>
                <img
                  src={localDataUrl}
                  alt={alt || 'Selected upload preview'}
                  className="max-h-28 w-full rounded-md border border-border bg-muted object-contain"
                />
                <label className="flex items-center gap-2 text-xs text-foreground">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-primary"
                    checked={embedDirectly}
                    onChange={(e) => setEmbedDirectly(e.target.checked)}
                  />
                  Embed base64 directly inside Markdown
                </label>
              </>
            )}
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Insert image
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
