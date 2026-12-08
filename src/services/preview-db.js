const DB_NAME = 'bookmarks-manager-db';
const DB_VERSION = 1;
const STORE_NAME = 'previews';

let dbPromise = null;
const objectUrlCache = new Map();

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'url' });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('capturedAt', 'capturedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function revokeCachedUrl(url) {
  const existing = objectUrlCache.get(url);
  if (existing) {
    URL.revokeObjectURL(existing);
    objectUrlCache.delete(url);
  }
}

/**
 * Recupera o registro completo de preview de uma URL.
 * @param {string} url
 * @returns {Promise<any | null>}
 */
export async function getPreview(url) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(url);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Salva ou atualiza o preview de uma URL no IndexedDB.
 * @param {{
 *   url: string,
 *   blob?: Blob | null,
 *   mimeType?: string,
 *   source?: 'screenshot' | 'og' | 'check',
 *   status: 'captured' | 'failed' | 'broken',
 *   httpStatus?: number | null,
 *   sizeBytes?: number,
 *   capturedAt?: number
 * }} record
 * @returns {Promise<void>}
 */
export async function putPreview(record) {
  const db = await openDb();
  revokeCachedUrl(record.url);

  const payload = {
    url: record.url,
    blob: record.blob ?? null,
    mimeType: record.mimeType ?? (record.blob ? record.blob.type : ''),
    source: record.source ?? 'screenshot',
    status: record.status,
    httpStatus: record.httpStatus ?? null,
    sizeBytes: record.sizeBytes ?? (record.blob ? record.blob.size : 0),
    capturedAt: record.capturedAt ?? Date.now(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(payload);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Remove o preview em cache de uma URL.
 * @param {string} url
 * @returns {Promise<void>}
 */
export async function deletePreview(url) {
  const db = await openDb();
  revokeCachedUrl(url);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(url);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Limpa todo o cache local de previews.
 * @returns {Promise<void>}
 */
export async function clearAllPreviews() {
  const db = await openDb();
  for (const objUrl of objectUrlCache.values()) {
    URL.revokeObjectURL(objUrl);
  }
  objectUrlCache.clear();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Retorna mapa de metadados e Object URLs reutilizáveis + totais de cache.
 * @returns {Promise<{
 *   byUrl: Map<string, { url: string, status: string, source: string, httpStatus: number | null, sizeBytes: number, capturedAt: number, objectUrl: string | null }>,
 *   capturedCount: number,
 *   brokenCount: number,
 *   totalBytes: number
 * }>}
 */
export async function getAllPreviewsSummary() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const rows = req.result ?? [];
      const byUrl = new Map();
      let capturedCount = 0;
      let brokenCount = 0;
      let totalBytes = 0;

      for (const row of rows) {
        let objectUrl = objectUrlCache.get(row.url) ?? null;
        if (row.blob && !objectUrl) {
          objectUrl = URL.createObjectURL(row.blob);
          objectUrlCache.set(row.url, objectUrl);
        }
        if (row.status === 'captured' && row.blob) {
          capturedCount += 1;
        }
        if (row.status === 'broken') {
          brokenCount += 1;
        }
        totalBytes += row.sizeBytes || 0;

        byUrl.set(row.url, {
          url: row.url,
          status: row.status,
          source: row.source,
          httpStatus: row.httpStatus ?? null,
          sizeBytes: row.sizeBytes || 0,
          capturedAt: row.capturedAt || 0,
          objectUrl,
        });
      }

      resolve({ byUrl, capturedCount, brokenCount, totalBytes });
    };
    req.onerror = () => reject(req.error);
  });
}
