import { ResearchDatabase } from '../types/research';
import { createInitialDatabase } from '../data/initialSeed';

const DB_NAME = 'catalytic_methanolysis_research_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const RECORD_KEY = 'research_database_v1';
const LOCAL_FALLBACK_KEY = 'catalytic_methanolysis_research_db_v1';

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadResearchDatabase(): Promise<{
  db: ResearchDatabase;
  storageEngine: 'IndexedDB' | 'localStorage';
}> {
  if (hasIndexedDB()) {
    try {
      const idb = await openDatabase();
      const stored = await new Promise<ResearchDatabase | undefined>((resolve, reject) => {
        const tx = idb.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(RECORD_KEY);
        req.onsuccess = () => resolve(req.result as ResearchDatabase | undefined);
        req.onerror = () => reject(req.error);
      });
      idb.close();

      if (stored && stored.schemaVersion && Array.isArray(stored.tasks)) {
        return { db: stored, storageEngine: 'IndexedDB' };
      }

      // Check localStorage fallback before seeding fresh
      const lsRaw = typeof localStorage !== 'undefined' ? localStorage.getItem(LOCAL_FALLBACK_KEY) : null;
      if (lsRaw) {
        const parsed = JSON.parse(lsRaw) as ResearchDatabase;
        if (parsed && Array.isArray(parsed.tasks)) {
          await saveResearchDatabase(parsed);
          return { db: parsed, storageEngine: 'IndexedDB' };
        }
      }

      const fresh = createInitialDatabase();
      await saveResearchDatabase(fresh);
      return { db: fresh, storageEngine: 'IndexedDB' };
    } catch {
      // Fall back to localStorage if IndexedDB is blocked in private mode
    }
  }

  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as ResearchDatabase;
        if (parsed && Array.isArray(parsed.tasks)) {
          return { db: parsed, storageEngine: 'localStorage' };
        }
      } catch {
        // Ignore malformed localStorage and re-seed
      }
    }
    const fresh = createInitialDatabase();
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(fresh));
    return { db: fresh, storageEngine: 'localStorage' };
  }

  return { db: createInitialDatabase(), storageEngine: 'localStorage' };
}

export async function saveResearchDatabase(data: ResearchDatabase): Promise<void> {
  const payload: ResearchDatabase = {
    ...data,
    lastUpdated: new Date().toISOString(),
  };

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors on mirror
    }
  }

  if (hasIndexedDB()) {
    const idb = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(payload, RECORD_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('IndexedDB write failed'));
    });
    idb.close();
  }
}

export async function resetResearchDatabase(): Promise<ResearchDatabase> {
  const fresh = createInitialDatabase();
  await saveResearchDatabase(fresh);
  return fresh;
}

export function validateImportedDatabase(candidate: unknown): candidate is ResearchDatabase {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<ResearchDatabase>;
  return (
    typeof obj.schemaVersion === 'number' &&
    Boolean(obj.settings) &&
    Array.isArray(obj.tasks) &&
    Array.isArray(obj.literature) &&
    Array.isArray(obj.experiments) &&
    Array.isArray(obj.catalysts) &&
    Array.isArray(obj.characterizations) &&
    Array.isArray(obj.journal) &&
    Array.isArray(obj.chemicals) &&
    Array.isArray(obj.equipment) &&
    Array.isArray(obj.references) &&
    Array.isArray(obj.milestones)
  );
}
