import { putPreview } from '../services/preview-db.js';
import { isCapturableUrl, isSeparatorNode } from '../utils/format.js';

const MANAGER_PATH = 'src/pages/manager/manager.html';
const STORAGE_KEY = 'bm_settings';

let bookmarkedUrlsCache = null;
let lastPassiveCaptureAt = 0;

/**
 * Abre ou foca a aba do Bookmarks Manager quando o usuário clica no ícone da extensão.
 */
chrome.action.onClicked.addListener(async () => {
  const targetUrl = chrome.runtime.getURL(MANAGER_PATH);
  const existingTabs = await chrome.tabs.query({ url: targetUrl });

  if (existingTabs.length > 0) {
    const tab = existingTabs[0];
    await chrome.tabs.update(tab.id, { active: true });
    if (tab.windowId !== undefined) {
      await chrome.windows.update(tab.windowId, { focused: true });
    }
    return;
  }

  await chrome.tabs.create({ url: targetUrl });
});

async function refreshBookmarkedUrlsCache() {
  const tree = await chrome.bookmarks.getTree();
  const urls = new Set();

  function walk(node) {
    if (node.url !== undefined) {
      if (!isSeparatorNode(node) && isCapturableUrl(node.url)) {
        urls.add(node.url);
      }
      return;
    }
    for (const child of node.children ?? []) {
      walk(child);
    }
  }

  if (tree[0]) walk(tree[0]);
  bookmarkedUrlsCache = urls;
  return urls;
}

function invalidateBookmarkedCache() {
  bookmarkedUrlsCache = null;
}

chrome.bookmarks.onCreated.addListener(invalidateBookmarkedCache);
chrome.bookmarks.onRemoved.addListener(invalidateBookmarkedCache);
chrome.bookmarks.onChanged.addListener(invalidateBookmarkedCache);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function compressDataUrlInWorker(dataUrl, maxWidth = 800, maxHeight = 520, quality = 0.82) {
  const res = await fetch(dataUrl);
  const rawBlob = await res.blob();
  const bitmap = await createImageBitmap(rawBlob);

  try {
    const ratio = Math.min(
      maxWidth / Math.max(1, bitmap.width),
      maxHeight / Math.max(1, bitmap.height),
      1
    );
    const width = Math.max(1, Math.round(bitmap.width * ratio));
    const height = Math.max(1, Math.round(bitmap.height * ratio));

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, width, height);

    try {
      return await canvas.convertToBlob({ type: 'image/webp', quality });
    } catch {
      return await canvas.convertToBlob({ type: 'image/jpeg', quality });
    }
  } finally {
    bitmap.close();
  }
}

/**
 * Captura passiva e silenciosa: quando o usuário visita normalmente um favorito no Chrome,
 * salva o preview da aba já aberta sem abrir nenhuma janela extra (funciona também em sites logados e localhost).
 */
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;
  if (!tab?.active || !tab.url || !isCapturableUrl(tab.url)) return;

  const managerUrl = chrome.runtime.getURL(MANAGER_PATH);
  if (tab.url.startsWith(managerUrl)) return;

  try {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    const settings = stored?.[STORAGE_KEY] ?? {};
    if (settings.usePassiveCapture === false) return;

    const urlSet = bookmarkedUrlsCache ?? (await refreshBookmarkedUrlsCache());
    if (!urlSet.has(tab.url)) return;

    const now = Date.now();
    if (now - lastPassiveCaptureAt < 2000) return;
    lastPassiveCaptureAt = now;

    await sleep(900);

    const currentTab = await chrome.tabs.get(tabId).catch(() => null);
    if (!currentTab?.active || currentTab.url !== tab.url) return;

    const win = await chrome.windows.get(currentTab.windowId).catch(() => null);
    if (!win?.focused) return;

    const dataUrl = await chrome.tabs.captureVisibleTab(currentTab.windowId, {
      format: 'jpeg',
      quality: 82,
    });
    if (!dataUrl) return;

    const blob = await compressDataUrlInWorker(dataUrl);
    await putPreview({
      url: currentTab.url,
      blob,
      source: 'passive',
      status: 'captured',
      httpStatus: 200,
    });

    chrome.runtime.sendMessage({ type: 'PREVIEW_UPDATED', url: currentTab.url }).catch(() => {});
  } catch {
    // Falhas transitórias (troca de aba, aba protegida, janela sem foco) são ignoradas silenciosamente.
  }
});
