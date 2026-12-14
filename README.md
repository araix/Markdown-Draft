# Markdown Draft

A local-first visual blog editor for drafting, previewing, and managing Markdown posts with YAML frontmatter. All workspaces, articles, and local image previews stay in your browser.

## Features

- **Four editing modes**
  - **Visual** — Tiptap WYSIWYG editor with headings, bold/italic/underline/strikethrough, highlights, inline code, code blocks, bullet/numbered/task lists, blockquotes, links, images, tables, horizontal rules, and a selection bubble menu.
  - **Split** — Side-by-side raw Markdown + YAML editor and live article preview.
  - **Markdown** — Raw Markdown and YAML frontmatter editor with live YAML validation and one-click formatting.
  - **Preview** — Published-style article preview with a collapsible SEO & Metadata Summary.
- **Frontmatter & SEO inspector** — Edit `title`, `author`, `featuredImage`, `pubDate`/`modDate` (UTC ISO timestamps with quick "Set now" / "Update now" actions), `categories`, `tags` (with quick-add suggestions), `excerpt`, SEO `description` (with a 160-character meter), live search snippet preview, and custom YAML fields.
- **Multi-workspace organization** — Create, edit, and delete workspaces, each with its own articles and normalized `https://` root URL for resolving relative image paths (e.g. `/images/example.webp`).
- **Local-first storage & auto-save** — Persists to IndexedDB (`markdown-draft-db`) with a `localStorage` fallback, debounced auto-save, and manual flush via `Ctrl/Cmd+S`. Hover the topbar **Saved** badge to view the last saved time.
- **Import, export & backup**
  - Drag-and-drop or import `.md`, `.markdown`, or `.txt` files into the active workspace.
  - Open the three-dot menu beside **Preview** to **Copy full Markdown** or **Export .md**.
  - Duplicate, export, or delete individual posts (with undo toast) from the sidebar.
  - Export and restore full JSON backups of all workspaces and posts.
- **Local image previews** — Attach local image files for in-browser preview while keeping your Markdown image paths unchanged.
- **Sanitized rendering & themes** — Uses the native `Element.setHTML()` Sanitizer API when available with a DOMPurify fallback, plus an **Auto / Light / Dark** theme switcher.
- **Live document stats** — Word count, character count, and estimated reading time in the Visual editor footer.

## Tech Stack

- **UI & Build:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, Radix UI, Lucide icons
- **Editor:** Tiptap 3 (`StarterKit`, `Highlight`, `Image`, `TaskList`/`TaskItem`, `TableKit`, `Placeholder`, `Typography`)
- **Markdown & YAML:** `marked`, `turndown` + `turndown-plugin-gfm`, `js-yaml`
- **Security:** `dompurify` (fallback for native Sanitizer API)

## Prerequisites

- [Node.js](https://nodejs.org/) `>= 20`
- [pnpm](https://pnpm.io/) `>= 9` (pinned to `pnpm@12.23.0` via `packageManager` in `package.json`)

This project enforces **pnpm** via `packageManager`, `engines`, and `.npmrc` (`engine-strict=true`). If you use Corepack, enable it once:

```sh
corepack enable
```

## Getting Started

Install dependencies:

```sh
pnpm install
```

Start the development server:

```sh
pnpm dev
```

Type-check and build for production:

```sh
pnpm build
```

Preview the production build locally:

```sh
pnpm preview
```

## Available Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Starts the Vite dev server |
| `pnpm build` | Runs `tsc --noEmit` and builds the app into `dist/` |
| `pnpm preview` | Serves the production build from `dist/` |

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + S` | Flush and save pending changes immediately |
| `Ctrl/Cmd + K` | Insert or edit a link (Visual editor) |
| `Ctrl/Cmd + B` / `I` / `U` | Toggle bold / italic / underline (Visual editor) |
| `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z` | Undo / redo (Visual editor) |
| `Enter` or `,` | Add a category or tag chip (`Backspace` removes the last chip when empty) |

## Project Structure

```text
├── index.html                  # Entry HTML, theme bootstrap, Google Fonts
├── package.json                # Dependencies, scripts, pnpm enforcement
├── .npmrc                      # Enforces engine-strict=true for pnpm usage
├── vite.config.ts              # Vite + React + Tailwind v4 config (`@/` alias)
├── tsconfig.json               # TypeScript compiler config
├── components.json             # UI component configuration
└── src/
    ├── main.tsx                # React root entry point
    ├── App.tsx                 # Layout, topbar, view tabs, workspace & doc state
    ├── types.ts                # Core TypeScript types
    ├── index.css               # Theme tokens, Tailwind config, editorial prose CSS
    ├── components/
    │   ├── Sidebar.tsx         # Workspace switcher, search, filter, post list, backup/theme
    │   ├── MetadataPanel.tsx   # Hero image, title, collapsible Frontmatter & SEO inspector
    │   ├── RichEditor.tsx      # Tiptap WYSIWYG editor, toolbar, and bubble menu
    │   ├── MarkdownSourceEditor.tsx # Raw Markdown + YAML editor with validation & formatting
    │   ├── ArticlePreview.tsx  # Rendered blog preview with SEO & Metadata summary
    │   ├── ChipInput.tsx       # Category and tag chip input with quick-add suggestions
    │   ├── Dialogs.tsx         # Link, image, and delete confirmation dialogs
    │   ├── WorkspaceDialog.tsx # Create/edit workspace modal
    │   ├── ToastRegion.tsx     # Toast notifications (including undo actions)
    │   └── ui/                 # Radix-based UI primitives
    ├── hooks/
    │   ├── useTheme.ts         # System / light / dark theme preference hook
    │   └── useFocusgroupFallback.ts # Roving focus fallback for the editor toolbar
    └── lib/
        ├── markdown.ts         # YAML frontmatter parse/serialize, Markdown <-> HTML, helpers
        ├── sanitize.ts         # HTML sanitization (`setHTML` + DOMPurify fallback)
        ├── storage.ts          # IndexedDB persistence with localStorage fallback
        ├── seedPosts.ts        # Initial seed workspace
        └── utils.ts            # Classname merge helper
```

## Data Storage & Privacy

There is no backend server. Workspaces, posts, and attached local image previews are stored in your browser via IndexedDB (`markdown-draft-db`, falling back to `localStorage`). Use **Backup** / **Restore** in the sidebar footer to move data between browsers or keep a snapshot.
