// IndexedDB Persistence Layer for LinguaQuiz iPadOS Offline PWA

const DB_NAME = 'LinguaQuiz_iPad_DB';
const DB_VERSION = 1;

const STORES = [
  'meta',          // key-value: settings, initialized, next_ids
  'folders',       // keyPath: 'id'
  'study_sets',    // keyPath: 'id'
  'cards',         // keyPath: 'id', index: 'set_id'
  'srs_state',     // keyPath: 'card_id'
  'study_logs',    // keyPath: 'id' (autoIncrement)
  'high_scores',   // keyPath: 'id' (autoIncrement)
  'writing_drafts',// keyPath: 'id' (autoIncrement)
];

let dbPromise = null;

export function openLocalDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('folders')) db.createObjectStore('folders', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('study_sets')) db.createObjectStore('study_sets', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('cards')) {
        const s = db.createObjectStore('cards', { keyPath: 'id' });
        s.createIndex('set_id', 'set_id', { unique: false });
      }
      if (!db.objectStoreNames.contains('srs_state')) db.createObjectStore('srs_state', { keyPath: 'card_id' });
      if (!db.objectStoreNames.contains('study_logs')) db.createObjectStore('study_logs', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('high_scores')) db.createObjectStore('high_scores', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('writing_drafts')) db.createObjectStore('writing_drafts', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function idbGet(storeName, key) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGetAll(storeName) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGetByIndex(storeName, indexName, value) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).index(indexName).getAll(value);
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPut(storeName, value) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).put(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPutMany(storeName, items) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) store.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbDelete(storeName, key) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbClearAll() {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES, 'readwrite');
    for (const s of STORES) tx.objectStore(s).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function exportAllStores() {
  const out = { exported_at: new Date().toISOString(), app: 'LinguaQuiz-iPad', version: 1, stores: {} };
  for (const s of STORES) {
    out.stores[s] = await idbGetAll(s);
  }
  return out;
}

export async function restoreAllStores(backupObj) {
  if (!backupObj || !backupObj.stores) throw new Error('Archivo de backup inválido');
  await idbClearAll();
  for (const s of STORES) {
    const rows = backupObj.stores[s];
    if (Array.isArray(rows) && rows.length) {
      await idbPutMany(s, rows);
    }
  }
}
