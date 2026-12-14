import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, Sparkles } from 'lucide-react';
import type { BlogFrontmatter } from '@/types';
import { parseMarkdownDocument, serializeMarkdownDocument } from '@/lib/markdown';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface MarkdownSourceEditorProps {
  paneId: string;
  docId: string;
  frontmatter: BlogFrontmatter;
  bodyMarkdown: string;
  onApplyParsed: (frontmatter: BlogFrontmatter, bodyMarkdown: string) => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
  standalone?: boolean;
}

export function MarkdownSourceEditor({
  paneId,
  docId,
  frontmatter,
  bodyMarkdown,
  onApplyParsed,
  onNotify,
  standalone = false,
}: MarkdownSourceEditorProps) {
  const serialized = serializeMarkdownDocument(frontmatter, bodyMarkdown);
  const [draft, setDraft] = useState(serialized);
  const [yamlError, setYamlError] = useState<string | null>(null);
  const lastDocIdRef = useRef(docId);
  const lastSerializedRef = useRef(serialized);

  useEffect(() => {
    if (lastDocIdRef.current !== docId || serialized !== lastSerializedRef.current) {
      lastDocIdRef.current = docId;
      lastSerializedRef.current = serialized;
      setDraft(serialized);
      setYamlError(null);
    }
  }, [docId, serialized]);

  const handleChange = (nextRaw: string) => {
    setDraft(nextRaw);
    const parsed = parseMarkdownDocument(nextRaw);
    if (parsed.yamlError) {
      setYamlError(parsed.yamlError);
      return;
    }
    setYamlError(null);
    lastSerializedRef.current = serializeMarkdownDocument(
      parsed.frontmatter,
      parsed.bodyMarkdown,
    );
    onApplyParsed(parsed.frontmatter, parsed.bodyMarkdown);
  };

  const handleNormalize = () => {
    const parsed = parseMarkdownDocument(draft);
    if (parsed.yamlError) {
      setYamlError(parsed.yamlError);
      onNotify('Fix YAML syntax error before formatting.', 'error');
      return;
    }
    const clean = serializeMarkdownDocument(parsed.frontmatter, parsed.bodyMarkdown);
    lastSerializedRef.current = clean;
    setDraft(clean);
    setYamlError(null);
    onApplyParsed(parsed.frontmatter, parsed.bodyMarkdown);
    onNotify('Formatted frontmatter and Markdown spacing.', 'success');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      onNotify('Copied full Markdown file to clipboard.', 'success');
    } catch {
      onNotify('Clipboard access denied.', 'error');
    }
  };

  const pane = (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col bg-card',
        !standalone && 'border-r border-border',
      )}
    >
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/35 px-3">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <span>Markdown + YAML</span>
          {yamlError ? (
            <Badge variant="destructive">
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
              YAML error
            </Badge>
          ) : (
            <Badge variant="success">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Valid
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={handleNormalize}
            title="Normalize frontmatter quoting and whitespace"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Format
          </Button>
          <Button type="button" variant="outline" size="xs" onClick={handleCopy}>
            <Copy className="h-3 w-3" aria-hidden="true" />
            Copy
          </Button>
        </div>
      </div>

      {yamlError && (
        <div
          role="alert"
          className="border-b border-border bg-danger-bg px-3 py-1.5 text-xs text-destructive"
        >
          <strong>YAML error:</strong> {yamlError}
        </div>
      )}

      <label htmlFor={`markdown-source-${paneId}-${docId}`} className="visually-hidden">
        Raw Markdown and YAML frontmatter
      </label>
      <textarea
        id={`markdown-source-${paneId}-${docId}`}
        value={draft}
        onChange={(e) => handleChange(e.target.value)}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="none"
        placeholder={'---\ntitle: "Your Post Title"\n---'}
        className="min-h-0 w-full flex-1 resize-none bg-card px-5 py-4 font-mono text-[12.5px] leading-relaxed text-foreground outline-none [tab-size:2]"
      />
    </div>
  );

  if (standalone) {
    return (
      <div className="mx-auto flex h-full w-full max-w-[900px] flex-col border-x border-border">
        {pane}
      </div>
    );
  }
  return pane;
}
