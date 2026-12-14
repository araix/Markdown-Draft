import type { BlogDocument, Workspace } from '../types';

const DB_NAME = 'markdown-draft-db';
const DB_VERSION = 2;
const STORE_DOCS = 'documents';
const STORE_WORKSPACES = 'workspaces';
const STORE_IMAGES = 'images';

const LS_FALLBACK_DOCS = 'markdown-draft-docs-v1';
const LS_FALLBACK_WORKSPACES = 'markdown-draft-workspaces-v1';
const LS_ACTIVE_DOC = 'markdown-draft-active-id-v1';
const LS_ACTIVE_WORKSPACE = 'markdown-draft-active-workspace-v1';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_DOCS)) {
            db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_WORKSPACES)) {
            db.createObjectStore(STORE_WORKSPACES, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_IMAGES)) {
            db.createObjectStore(STORE_IMAGES);
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

/* ========================= Workspaces ========================= */

function loadFallbackWorkspaces(): Workspace[] {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_WORKSPACES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Workspace[]) : [];
  } catch {
    return [];
  }
}

export async function loadAllWorkspaces(): Promise<Workspace[]> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_WORKSPACES, 'readonly');
        const req = tx.objectStore(STORE_WORKSPACES).getAll();
        req.onsuccess = () => resolve((req.result as Workspace[]) || []);
        req.onerror = () => resolve(loadFallbackWorkspaces());
      } catch {
        resolve(loadFallbackWorkspaces());
      }
    });
  }
  return loadFallbackWorkspaces();
}

export async function saveWorkspace(workspace: Workspace): Promise<void> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_WORKSPACES, 'readwrite');
        tx.objectStore(STORE_WORKSPACES).put(workspace);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to save workspace'));
      } catch (err) {
        reject(err);
      }
    });
  }
  const existing = loadFallbackWorkspaces().filter((w) => w.id !== workspace.id);
  localStorage.setItem(LS_FALLBACK_WORKSPACES, JSON.stringify([...existing, workspace]));
}

export async function saveAllWorkspaces(workspaces: Workspace[]): Promise<void> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_WORKSPACES, 'readwrite');
        const store = tx.objectStore(STORE_WORKSPACES);
        store.clear();
        for (const ws of workspaces) {
          store.put(ws);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to save workspaces'));
      } catch (err) {
        reject(err);
      }
    });
  }
  localStorage.setItem(LS_FALLBACK_WORKSPACES, JSON.stringify(workspaces));
}

export async function deleteWorkspaceById(id: string): Promise<void> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_WORKSPACES, 'readwrite');
        tx.objectStore(STORE_WORKSPACES).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to delete workspace'));
      } catch (err) {
        reject(err);
      }
    });
  }
  const next = loadFallbackWorkspaces().filter((w) => w.id !== id);
  localStorage.setItem(LS_FALLBACK_WORKSPACES, JSON.stringify(next));
}

/* ========================= Documents ========================= */

function loadFallbackDocuments(): BlogDocument[] {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_DOCS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BlogDocument[]) : [];
  } catch {
    return [];
  }
}

export async function loadAllDocuments(): Promise<BlogDocument[]> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_DOCS, 'readonly');
        const req = tx.objectStore(STORE_DOCS).getAll();
        req.onsuccess = () => resolve((req.result as BlogDocument[]) || []);
        req.onerror = () => resolve(loadFallbackDocuments());
      } catch {
        resolve(loadFallbackDocuments());
      }
    });
  }
  return loadFallbackDocuments();
}

export async function saveDocument(doc: BlogDocument): Promise<void> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_DOCS, 'readwrite');
        tx.objectStore(STORE_DOCS).put(doc);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to save document'));
      } catch (err) {
        reject(err);
      }
    });
  }
  const existing = loadFallbackDocuments().filter((d) => d.id !== doc.id);
  localStorage.setItem(LS_FALLBACK_DOCS, JSON.stringify([...existing, doc]));
}

export async function saveAllDocuments(docs: BlogDocument[]): Promise<void> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_DOCS, 'readwrite');
        const store = tx.objectStore(STORE_DOCS);
        store.clear();
        for (const doc of docs) {
          store.put(doc);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to save documents'));
      } catch (err) {
        reject(err);
      }
    });
  }
  localStorage.setItem(LS_FALLBACK_DOCS, JSON.stringify(docs));
}

export async function deleteDocumentById(id: string): Promise<void> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_DOCS, 'readwrite');
        tx.objectStore(STORE_DOCS).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to delete document'));
      } catch (err) {
        reject(err);
      }
    });
  }
  const next = loadFallbackDocuments().filter((d) => d.id !== id);
  localStorage.setItem(LS_FALLBACK_DOCS, JSON.stringify(next));
}

/* ========================= Local Image Previews ========================= */

export async function saveLocalImage(pathKey: string, dataUrl: string): Promise<void> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_IMAGES, 'readwrite');
        tx.objectStore(STORE_IMAGES).put(dataUrl, pathKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to save image'));
      } catch (err) {
        reject(err);
      }
    });
  }
  try {
    localStorage.setItem(`md-img:${pathKey}`, dataUrl);
  } catch {
    throw new Error('Browser storage quota exceeded for image.');
  }
}

export async function loadAllLocalImages(): Promise<Record<string, string>> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_IMAGES, 'readonly');
        const store = tx.objectStore(STORE_IMAGES);
        const result: Record<string, string> = {};
        const req = store.openCursor();
        req.onsuccess = () => {
          const cursor = req.result;
          if (cursor) {
            result[String(cursor.key)] = String(cursor.value);
            cursor.continue();
          } else {
            resolve(result);
          }
        };
        req.onerror = () => resolve({});
      } catch {
        resolve({});
      }
    });
  }
  const result: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key?.startsWith('md-img:')) {
      const val = localStorage.getItem(key);
      if (val) result[key.slice(7)] = val;
    }
  }
  return result;
}

export async function deleteLocalImage(pathKey: string): Promise<void> {
  const db = await openDatabase();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_IMAGES, 'readwrite');
        tx.objectStore(STORE_IMAGES).delete(pathKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  localStorage.removeItem(`md-img:${pathKey}`);
}

/* ========================= UI Selection State ========================= */

export function loadActiveDocumentId(): string | null {
  try {
    return localStorage.getItem(LS_ACTIVE_DOC);
  } catch {
    return null;
  }
}

export function saveActiveDocumentId(id: string | null): void {
  try {
    if (id) localStorage.setItem(LS_ACTIVE_DOC, id);
    else localStorage.removeItem(LS_ACTIVE_DOC);
  } catch {
    // ignore
  }
}

export function loadActiveWorkspaceId(): string | null {
  try {
    return localStorage.getItem(LS_ACTIVE_WORKSPACE);
  } catch {
    return null;
  }
}

export function saveActiveWorkspaceId(id: string | null): void {
  try {
    if (id) localStorage.setItem(LS_ACTIVE_WORKSPACE, id);
    else localStorage.removeItem(LS_ACTIVE_WORKSPACE);
  } catch {
    // ignore
  }
}
