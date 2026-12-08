const DEFAULT_SETTINGS = {
  language: 'pt-BR', // 'pt-BR' | 'en-US'
  theme: 'auto', // 'auto' | 'light' | 'dark'
  pageSize: 10, // 10 | 25 | 50
  viewMode: 'grid', // 'grid' | 'list'
  cardSize: 'medium', // 'compact' | 'medium' | 'large'
  lastFolderId: '1',
  autoFetchOg: true,
  useRemoteScreenshot: true,
  usePassiveCapture: true,
};

const STORAGE_KEY = 'bm_settings';

/**
 * Carrega preferências da extensão via chrome.storage.local.
 * @returns {Promise<typeof DEFAULT_SETTINGS>}
 */
export async function loadSettings() {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) {
    return { ...DEFAULT_SETTINGS };
  }
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return { ...DEFAULT_SETTINGS, ...(result?.[STORAGE_KEY] ?? {}) };
}

/**
 * Atualiza parcialmente as preferências salvas.
 * @param {Partial<typeof DEFAULT_SETTINGS>} patch
 * @returns {Promise<typeof DEFAULT_SETTINGS>}
 */
export async function saveSettings(patch) {
  const current = await loadSettings();
  const next = { ...current, ...patch };
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    await chrome.storage.local.set({ [STORAGE_KEY]: next });
  }
  return next;
}
