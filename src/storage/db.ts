// Tiny zero-dependency IndexedDB wrapper. Local-first storage, on-device, no server.
// See docs/IMPLEMENTATION_PLAN.md "Storage & persistence".

const DB_NAME = 'encompass';
const DB_VERSION = 2;

export const STORES = {
  profile: 'profile', // single record under key 'current'
  events: 'events', // append-only, autoIncrement id, index on ts
  exerciseState: 'exerciseState', // keyed by exerciseId
  library: 'library', // keyed by exercise id
  videos: 'videos', // keyed by exerciseId -> saved video URL
  meta: 'meta', // misc key/value (e.g. seeded flag)
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.profile)) db.createObjectStore(STORES.profile);
      if (!db.objectStoreNames.contains(STORES.events)) {
        const s = db.createObjectStore(STORES.events, { keyPath: 'id', autoIncrement: true });
        s.createIndex('ts', 'ts');
      }
      if (!db.objectStoreNames.contains(STORES.exerciseState)) {
        db.createObjectStore(STORES.exerciseState, { keyPath: 'exerciseId' });
      }
      if (!db.objectStoreNames.contains(STORES.library)) {
        db.createObjectStore(STORES.library, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.videos)) db.createObjectStore(STORES.videos);
      if (!db.objectStoreNames.contains(STORES.meta)) db.createObjectStore(STORES.meta);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

export const idbGet = <T>(store: string, key: IDBValidKey) => tx<T>(store, 'readonly', (s) => s.get(key) as IDBRequest<T>);
export const idbPut = (store: string, value: unknown, key?: IDBValidKey) =>
  tx(store, 'readwrite', (s) => (key === undefined ? s.put(value) : s.put(value, key)));
export const idbDelete = (store: string, key: IDBValidKey) => tx(store, 'readwrite', (s) => s.delete(key));
export const idbGetAll = <T>(store: string) => tx<T[]>(store, 'readonly', (s) => s.getAll() as IDBRequest<T[]>);
export const idbClear = (store: string) => tx(store, 'readwrite', (s) => s.clear());

/** Ask the browser not to evict our storage (best-effort; improves durability). */
export async function requestPersistentStorage(): Promise<boolean> {
  if (navigator.storage?.persist) return navigator.storage.persist();
  return false;
}
