export interface Workspace {
  id: string;
  name: string;
  /** Normalized root website URL with https:// and no trailing slash (e.g. "https://example.com"). */
  rootUrl: string;
  createdAt: number;
  updatedAt: number;
}

export interface BlogFrontmatter {
  title: string;
  author: string;
  pubDate: string;
  modDate: string;
  categories: string[];
  tags: string[];
  featuredImage: string;
  excerpt: string;
  description: string;
  extra: Record<string, unknown>;
}

export interface BlogDocument {
  id: string;
  workspaceId: string;
  filename: string;
  frontmatter: BlogFrontmatter;
  bodyMarkdown: string;
  createdAt: number;
  updatedAt: number;
}

export type ViewMode = 'visual' | 'split' | 'markdown' | 'preview';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}
