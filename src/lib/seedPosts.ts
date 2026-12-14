import type { Workspace } from '../types';

export const DEFAULT_WORKSPACE_ID = 'ws-example';

export function createSeedWorkspace(): Workspace {
  const now = Date.now();
  return {
    id: DEFAULT_WORKSPACE_ID,
    name: 'Wordspace',
    rootUrl: 'https://example.com',
    createdAt: now - 1000 * 60 * 60 * 24 * 5,
    updatedAt: now - 1000 * 60 * 12,
  };
}
