// Persistence. Small things (settings, sources, favourites) live in
// localStorage; channel catalogues can be tens of megabytes and live in
// IndexedDB. Everything stays on the device.

const PREFIX = 'fm:';

export const kv = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch { /* storage unavailable */ }
  },
  clearAll() {
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(PREFIX))
        .forEach((k) => localStorage.removeItem(k));
    } catch { /* storage unavailable */ }
  },
};

const DB_NAME = 'flux-music';
const STORE = 'content';
let dbPromise = null;
// If IndexedDB is unavailable the app still works for the session.
const memory = new Map();

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let req;
    try {
      req = indexedDB.open(DB_NAME, 1);
    } catch (e) {
      reject(e);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB blocked'));
  }).catch((e) => {
    dbPromise = null;
    throw e;
  });
  return dbPromise;
}

function tx(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(req ? req.result : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error || new Error('IndexedDB transaction aborted'));
      }),
  );
}

export const content = {
  async get(id) {
    if (memory.has(id)) return memory.get(id);
    try {
      return (await tx('readonly', (s) => s.get(id))) || null;
    } catch {
      return null;
    }
  },
  /** Returns true when the data reached IndexedDB, false when only kept in memory. */
  async put(id, data) {
    try {
      await tx('readwrite', (s) => s.put(data, id));
      memory.delete(id);
      return true;
    } catch {
      memory.set(id, data);
      return false;
    }
  },
  async remove(id) {
    memory.delete(id);
    try {
      await tx('readwrite', (s) => s.delete(id));
    } catch { /* nothing stored */ }
  },
  async clearAll() {
    memory.clear();
    try {
      await tx('readwrite', (s) => s.clear());
    } catch { /* nothing stored */ }
  },
};

export function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch { /* not supported */ }
}
