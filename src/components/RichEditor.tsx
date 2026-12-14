import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import Typography from '@tiptap/extension-typography';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import {
  Bold,
  CheckSquare,
  Code,
  Columns3,
  Copy,
  Eraser,
  FileCode2,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  MoreVertical,
  Quote,
  Redo2,
  Rows3,
  Strikethrough,
  Table2,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import {
  htmlToMarkdown,
  hydrateHtmlImages,
  markdownToHtml,
  resolveArticleImageUrl,
} from '@/lib/markdown';
import { sanitizeHtmlString } from '@/lib/sanitize';
import { cn } from '@/lib/utils';
import { useRovingFocusFallback } from '@/hooks/useFocusgroupFallback';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ImageDialog, LinkDialog } from './Dialogs';

const SmartImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-original-src': {
        default: null,
        parseHTML: (el) => el.getAttribute('data-original-src'),
        renderHTML: (attrs) =>
          attrs['data-original-src']
            ? { 'data-original-src': attrs['data-original-src'] }
            : {},
      },
    };
  },
});

interface RichEditorProps {
  docId: string;
  bodyMarkdown: string;
  onChangeMarkdown: (nextMarkdown: string) => void;
  workspaceRootUrl: string;
  localImages: Record<string, string>;
  onAttachLocalImage: (pathKey: string, dataUrl: string) => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

export function RichEditor({
  docId,
  bodyMarkdown,
  onChangeMarkdown,
  workspaceRootUrl,
  localImages,
  onAttachLocalImage,
  onNotify,
}: RichEditorProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const lastEmittedMdRef = useRef<string>(bodyMarkdown);
  const lastDocIdRef = useRef<string>(docId);
  const lastRootUrlRef = useRef<string>(workspaceRootUrl);

  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkInitialUrl, setLinkInitialUrl] = useState('');
  const [linkInitialText, setLinkInitialText] = useState('');
  const [hasExistingLink, setHasExistingLink] = useState(false);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);

  useRovingFocusFallback(toolbarRef, 'button, select');

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        link: {
          openOnClick: false,
          autolink: true,
          linkOnPaste: true,
        },
      }),
      Highlight,
      Typography,
      SmartImage.configure({
        HTMLAttributes: { loading: 'lazy' },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({
        table: { resizable: false },
      }),
      Placeholder.configure({
        placeholder:
          'Start writing your story… Type ## for headings, - for bullets, > for quotes.',
      }),
    ],
    content: hydrateHtmlImages(
      sanitizeHtmlString(markdownToHtml(bodyMarkdown)),
      workspaceRootUrl,
      localImages,
    ),
    editorProps: {
      attributes: {
        class: 'prose-editorial',
        id: 'wysiwyg-editor-content',
        'aria-label': 'Blog post content editor',
      },
      handleKeyDown: (_view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault();
          openLinkDialog();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      const md = htmlToMarkdown(ed.getHTML());
      lastEmittedMdRef.current = md;
      onChangeMarkdown(md);
    },
  });

  const toolbarState = useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      block: ed.isActive('heading', { level: 1 })
        ? 'h1'
        : ed.isActive('heading', { level: 2 })
          ? 'h2'
          : ed.isActive('heading', { level: 3 })
            ? 'h3'
            : ed.isActive('heading', { level: 4 })
              ? 'h4'
              : ed.isActive('codeBlock')
                ? 'codeBlock'
                : 'paragraph',
      bold: ed.isActive('bold'),
      italic: ed.isActive('italic'),
      underline: ed.isActive('underline'),
      strike: ed.isActive('strike'),
      highlight: ed.isActive('highlight'),
      code: ed.isActive('code'),
      bulletList: ed.isActive('bulletList'),
      orderedList: ed.isActive('orderedList'),
      taskList: ed.isActive('taskList'),
      blockquote: ed.isActive('blockquote'),
      link: ed.isActive('link'),
      inTable: ed.isActive('table'),
      canUndo: ed.can().undo(),
      canRedo: ed.can().redo(),
    }),
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const isDocSwitch = lastDocIdRef.current !== docId;
    const isRootUrlChange = lastRootUrlRef.current !== workspaceRootUrl;
    const isExternalEdit = bodyMarkdown !== lastEmittedMdRef.current;

    if (isDocSwitch || isExternalEdit || isRootUrlChange) {
      lastDocIdRef.current = docId;
      lastRootUrlRef.current = workspaceRootUrl;
      lastEmittedMdRef.current = bodyMarkdown;
      const html = hydrateHtmlImages(
        sanitizeHtmlString(markdownToHtml(bodyMarkdown)),
        workspaceRootUrl,
        localImages,
      );
      editor.commands.setContent(html, { emitUpdate: false });
    }
  }, [docId, bodyMarkdown, workspaceRootUrl, editor, localImages]);

  if (!editor || !toolbarState) return null;

  const handleBlockChange = (val: string) => {
    const chain = editor.chain().focus();
    if (val === 'paragraph') chain.setParagraph().run();
    else if (val === 'h1') chain.toggleHeading({ level: 1 }).run();
    else if (val === 'h2') chain.toggleHeading({ level: 2 }).run();
    else if (val === 'h3') chain.toggleHeading({ level: 3 }).run();
    else if (val === 'h4') chain.toggleHeading({ level: 4 }).run();
    else if (val === 'codeBlock') chain.toggleCodeBlock().run();
  };

  const openLinkDialog = () => {
    const prevHref = String(editor.getAttributes('link').href || '');
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, ' ');
    setLinkInitialUrl(prevHref);
    setLinkInitialText(selectedText);
    setHasExistingLink(Boolean(prevHref));
    setLinkDialogOpen(true);
  };

  const handleSaveLink = (url: string, text: string) => {
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, ' ');

    if (from === to && text) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text,
          marks: [{ type: 'link', attrs: { href: url } }],
        })
        .run();
    } else if (text && text !== selectedText && from !== to) {
      editor
        .chain()
        .focus()
        .insertContentAt(
          { from, to },
          {
            type: 'text',
            text,
            marks: [{ type: 'link', attrs: { href: url } }],
          },
        )
        .run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    }
  };

  const handleRemoveLink = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
  };

  const handleInsertImage = (
    src: string,
    alt: string,
    localPreviewDataUrl?: string,
  ) => {
    if (localPreviewDataUrl) {
      onAttachLocalImage(src, localPreviewDataUrl);
      editor
        .chain()
        .focus()
        .setImage({
          src: localPreviewDataUrl,
          alt,
          ...({ 'data-original-src': src } as Record<string, string>),
        })
        .run();
      return;
    }

    const resolved = resolveArticleImageUrl(src, workspaceRootUrl, localImages);
    if (resolved && resolved !== src) {
      editor
        .chain()
        .focus()
        .setImage({
          src: resolved,
          alt,
          ...({ 'data-original-src': src } as Record<string, string>),
        })
        .run();
    } else {
      editor.chain().focus().setImage({ src, alt }).run();
    }
  };

  const copyBodyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(htmlToMarkdown(editor.getHTML()));
      onNotify('Copied article Markdown to clipboard.', 'success');
    } catch {
      onNotify('Clipboard access denied. Copy from Markdown view instead.', 'error');
    }
  };

  const copyBodyHtml = async () => {
    try {
      await navigator.clipboard.writeText(editor.getHTML());
      onNotify('Copied article HTML to clipboard.', 'success');
    } catch {
      onNotify('Clipboard access denied.', 'error');
    }
  };

  const tbBtn = (active?: boolean, disabled?: boolean) =>
    cn(
      'inline-flex h-7 w-7 items-center justify-center rounded-sm border border-transparent text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
      !disabled && 'hover:bg-accent hover:text-foreground',
      active && 'border-border bg-secondary text-foreground shadow-xs',
      disabled && 'opacity-35 cursor-not-allowed',
    );

  return (
    <>
      <div className="sticky top-0 z-10 border-y border-border bg-card/95 px-3 py-1.5 backdrop-blur-xs">
        <div
          ref={toolbarRef}
          role="toolbar"
          aria-label="Text formatting"
          aria-controls="wysiwyg-editor-content"
          className="flex flex-wrap items-center gap-0.5"
          {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        >
          <div role="group" aria-label="History" className="inline-flex items-center gap-0.5">
            <button
              type="button"
              className={tbBtn(false, !toolbarState.canUndo)}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              aria-disabled={!toolbarState.canUndo}
              onClick={() => toolbarState.canUndo && editor.chain().focus().undo().run()}
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn(false, !toolbarState.canRedo)}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              aria-disabled={!toolbarState.canRedo}
              onClick={() => toolbarState.canRedo && editor.chain().focus().redo().run()}
            >
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <span role="separator" aria-orientation="vertical" className="mx-1 h-4 w-px bg-border" />

          <div role="group" aria-label="Block style" className="inline-flex items-center">
            <label htmlFor="block-style-select" className="visually-hidden">
              Text style
            </label>
            <select
              id="block-style-select"
              value={toolbarState.block}
              onChange={(e) => handleBlockChange(e.target.value)}
              className="h-7 rounded-sm border border-border bg-card px-2 text-xs font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="paragraph">Paragraph</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
              <option value="h4">Heading 4</option>
              <option value="h1">Heading 1</option>
              <option value="codeBlock">Code Block</option>
            </select>
          </div>

          <span role="separator" aria-orientation="vertical" className="mx-1 h-4 w-px bg-border" />

          <div role="group" aria-label="Inline formatting" className="inline-flex items-center gap-0.5">
            <button
              type="button"
              className={tbBtn(toolbarState.bold)}
              aria-label="Bold"
              title="Bold (Ctrl+B)"
              aria-pressed={toolbarState.bold}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn(toolbarState.italic)}
              aria-label="Italic"
              title="Italic (Ctrl+I)"
              aria-pressed={toolbarState.italic}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn(toolbarState.underline)}
              aria-label="Underline"
              title="Underline (Ctrl+U)"
              aria-pressed={toolbarState.underline}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn(toolbarState.strike)}
              aria-label="Strikethrough"
              title="Strikethrough"
              aria-pressed={toolbarState.strike}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn(toolbarState.highlight)}
              aria-label="Highlight"
              title="Highlight"
              aria-pressed={toolbarState.highlight}
              onClick={() => editor.chain().focus().toggleHighlight().run()}
            >
              <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn(toolbarState.code)}
              aria-label="Inline code"
              title="Inline code"
              aria-pressed={toolbarState.code}
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <Code className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <span role="separator" aria-orientation="vertical" className="mx-1 h-4 w-px bg-border" />

          <div role="group" aria-label="Lists and blocks" className="inline-flex items-center gap-0.5">
            <button
              type="button"
              className={tbBtn(toolbarState.bulletList)}
              aria-label="Bullet list"
              title="Bullet list"
              aria-pressed={toolbarState.bulletList}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn(toolbarState.orderedList)}
              aria-label="Numbered list"
              title="Numbered list"
              aria-pressed={toolbarState.orderedList}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn(toolbarState.taskList)}
              aria-label="Task list"
              title="Task list"
              aria-pressed={toolbarState.taskList}
              onClick={() => editor.chain().focus().toggleTaskList().run()}
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn(toolbarState.blockquote)}
              aria-label="Blockquote"
              title="Blockquote"
              aria-pressed={toolbarState.blockquote}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <Quote className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <span role="separator" aria-orientation="vertical" className="mx-1 h-4 w-px bg-border" />

          <div role="group" aria-label="Insert" className="inline-flex items-center gap-0.5">
            <button
              type="button"
              className={tbBtn(toolbarState.link)}
              aria-label="Insert or edit link"
              title="Insert link (Ctrl+K)"
              aria-pressed={toolbarState.link}
              onClick={openLinkDialog}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn()}
              aria-label="Insert image"
              title="Insert image"
              onClick={() => setImageDialogOpen(true)}
            >
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn()}
              aria-label="Insert table"
              title="Insert 3×3 table"
              onClick={() =>
                editor
                  .chain()
                  .focus()
                  .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                  .run()
              }
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={tbBtn()}
              aria-label="Insert divider"
              title="Horizontal rule"
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <span role="separator" aria-orientation="vertical" className="mx-1 h-4 w-px bg-border" />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={tbBtn()}
                aria-label="More formatting actions"
                title="More actions"
              >
                <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() => {
                  editor.chain().focus().unsetAllMarks().clearNodes().run();
                  onNotify('Cleared formatting on selection.', 'info');
                }}
              >
                <Eraser className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                Clear formatting
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={copyBodyMarkdown}>
                <Copy className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                Copy body Markdown
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={copyBodyHtml}>
                <FileCode2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                Copy body HTML
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {toolbarState.inTable && (
          <div
            role="group"
            aria-label="Table controls"
            className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-dashed border-border pt-1.5 text-[11px] text-muted-foreground"
          >
            <span className="mr-1 font-medium text-foreground">Table:</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => editor.chain().focus().addRowAfter().run()}
            >
              <Rows3 className="h-3 w-3" aria-hidden="true" />
              Row
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => editor.chain().focus().addColumnAfter().run()}
            >
              <Columns3 className="h-3 w-3" aria-hidden="true" />
              Column
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => editor.chain().focus().deleteRow().run()}
            >
              Del Row
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => editor.chain().focus().deleteColumn().run()}
            >
              Del Col
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="text-destructive hover:bg-danger-bg hover:text-destructive"
              onClick={() => editor.chain().focus().deleteTable().run()}
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Delete Table
            </Button>
          </div>
        )}
      </div>

      <BubbleMenu
        editor={editor}
        className="bubble-menu"
        shouldShow={({ state }) => !state.selection.empty && !editor.isActive('image')}
      >
        <button
          type="button"
          className={tbBtn(toolbarState.bold)}
          aria-label="Bold"
          aria-pressed={toolbarState.bold}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={tbBtn(toolbarState.italic)}
          aria-label="Italic"
          aria-pressed={toolbarState.italic}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={tbBtn(toolbarState.underline)}
          aria-label="Underline"
          aria-pressed={toolbarState.underline}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={tbBtn(toolbarState.code)}
          aria-label="Code"
          aria-pressed={toolbarState.code}
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <Code className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={tbBtn(toolbarState.highlight)}
          aria-label="Highlight"
          aria-pressed={toolbarState.highlight}
          onClick={() => editor.chain().focus().toggleHighlight().run()}
        >
          <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={tbBtn(toolbarState.link)}
          aria-label="Link"
          aria-pressed={toolbarState.link}
          onClick={openLinkDialog}
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </BubbleMenu>

      <div className="px-7 py-6 max-sm:px-4 max-sm:py-4">
        <EditorContent editor={editor} />
      </div>

      <LinkDialog
        open={linkDialogOpen}
        initialUrl={linkInitialUrl}
        initialText={linkInitialText}
        hasExistingLink={hasExistingLink}
        onSave={handleSaveLink}
        onRemove={handleRemoveLink}
        onClose={() => setLinkDialogOpen(false)}
      />

      <ImageDialog
        open={imageDialogOpen}
        workspaceRootUrl={workspaceRootUrl}
        onInsert={handleInsertImage}
        onClose={() => setImageDialogOpen(false)}
      />
    </>
  );
}
