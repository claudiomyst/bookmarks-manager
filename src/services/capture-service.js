import { isCapturableUrl, isPublicCapturableUrl } from '../utils/format.js';
import { t } from '../utils/i18n.js';
import { putPreview } from './preview-db.js';

const MIN_VALID_IMAGE_BYTES = 4000;

function abortableSleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('AbortError', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException('AbortError', 'AbortError'));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function createScopedController(timeoutMs, externalSignal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

/**
 * Redimensiona e comprime um Blob/URL de imagem para WebP (ou JPEG fallback) via canvas.
 * @param {string} srcUrl
 * @param {number} [maxWidth]
 * @param {number} [maxHeight]
 * @param {number} [quality]
 * @returns {Promise<Blob>}
 */
async function compressImageFromUrlOrData(srcUrl, maxWidth = 800, maxHeight = 520, quality = 0.82) {
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Falha ao decodificar imagem'));
    image.src = srcUrl;
  });

  const canvas = document.createElement('canvas');
  const ratio = Math.min(
    maxWidth / Math.max(1, img.naturalWidth),
    maxHeight / Math.max(1, img.naturalHeight),
    1
  );
  canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));

  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        canvas.toBlob(
          (fallback) => (fallback ? resolve(fallback) : reject(new Error('Falha ao gerar Blob'))),
          'image/jpeg',
          quality
        );
      },
      'image/webp',
      quality
    );
  });
}

async function compressFetchedImageBlob(rawBlob) {
  const objUrl = URL.createObjectURL(rawBlob);
  try {
    return await compressImageFromUrlOrData(objUrl);
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Serviço 1: WordPress mShots (silencioso, sem abrir janelas).
 * Se retornar o GIF placeholder (site ainda sendo gerado), aguarda 3,5s e tenta novamente uma vez.
 */
async function fetchMshotsScreenshot(url, externalSignal) {
  const endpoint = `https://s0.wp.com/mshots/v1/${encodeURIComponent(url)}?w=1280&h=800`;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (externalSignal?.aborted) return null;
    const scoped = createScopedController(10000, externalSignal);
    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        cache: 'no-store',
        redirect: 'follow',
        signal: scoped.signal,
      });
      if (!res.ok) return null;

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const isPlaceholderRedirect = res.url.includes('/mshots/v1/default');
      if (isPlaceholderRedirect || contentType.includes('gif')) {
        if (attempt === 0) {
          await abortableSleep(3500, externalSignal);
          continue;
        }
        return null;
      }

      if (!contentType.startsWith('image/')) return null;

      const rawBlob = await res.blob();
      if (rawBlob.size < MIN_VALID_IMAGE_BYTES) {
        if (attempt === 0) {
          await abortableSleep(3500, externalSignal);
          continue;
        }
        return null;
      }

      const compressed = await compressFetchedImageBlob(rawBlob);
      return { blob: compressed, source: 'mshots' };
    } catch (err) {
      if (err?.name === 'AbortError' && externalSignal?.aborted) throw err;
      return null;
    } finally {
      scoped.cleanup();
    }
  }

  return null;
}

/**
 * Serviço 2: Thum.io fallback silencioso.
 */
async function fetchThumIoScreenshot(url, externalSignal) {
  if (externalSignal?.aborted) return null;
  const endpoint = `https://image.thum.io/get/width/1200/crop/750/noanimate/${url}`;
  const scoped = createScopedController(12000, externalSignal);

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      redirect: 'follow',
      signal: scoped.signal,
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) return null;

    const rawBlob = await res.blob();
    if (rawBlob.size < MIN_VALID_IMAGE_BYTES) return null;

    const compressed = await compressFetchedImageBlob(rawBlob);
    return { blob: compressed, source: 'thumio' };
  } catch (err) {
    if (err?.name === 'AbortError' && externalSignal?.aborted) throw err;
    return null;
  } finally {
    scoped.cleanup();
  }
}

/**
 * Serviço 3: Microlink screenshot API fallback silencioso.
 */
async function fetchMicrolinkScreenshot(url, externalSignal) {
  if (externalSignal?.aborted) return null;
  const endpoint = `https://api.microlink.io/?url=${encodeURIComponent(url)}&screenshot=true&meta=false`;
  const scoped = createScopedController(12000, externalSignal);

  try {
    const res = await fetch(endpoint, { method: 'GET', signal: scoped.signal });
    if (!res.ok) return null;
    const json = await res.json();
    const shotUrl = json?.status === 'success' ? json?.data?.screenshot?.url : null;
    if (!shotUrl || !isCapturableUrl(shotUrl)) return null;

    const imgRes = await fetch(shotUrl, { method: 'GET', signal: scoped.signal });
    if (!imgRes.ok) return null;

    const rawBlob = await imgRes.blob();
    if (rawBlob.size < MIN_VALID_IMAGE_BYTES) return null;

    const compressed = await compressFetchedImageBlob(rawBlob);
    return { blob: compressed, source: 'microlink' };
  } catch (err) {
    if (err?.name === 'AbortError' && externalSignal?.aborted) throw err;
    return null;
  } finally {
    scoped.cleanup();
  }
}

/**
 * Camada local: tenta obter og:image / twitter:image / image_src diretamente do HTML do site.
 * Não marca 401/403/429 como link quebrado para evitar falsos positivos em proteção anti-bot.
 * @param {string} url
 * @param {AbortSignal} [externalSignal]
 * @returns {Promise<{ ok: boolean, status: 'captured' | 'miss' | 'broken' }>}
 */
export async function tryFetchOgPreview(url, externalSignal) {
  if (!isCapturableUrl(url)) return { ok: false, status: 'miss' };

  const scoped = createScopedController(5500, externalSignal);
  try {
    const res = await fetch(url, { method: 'GET', signal: scoped.signal, redirect: 'follow' });
    if (res.status === 404 || res.status === 410 || res.status >= 500) {
      await putPreview({ url, status: 'broken', source: 'og', httpStatus: res.status });
      return { ok: false, status: 'broken' };
    }
    if (!res.ok) {
      return { ok: false, status: 'miss' };
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) {
      return { ok: false, status: 'miss' };
    }

    const html = (await res.text()).slice(0, 200000);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const meta =
      doc.querySelector('meta[property="og:image"]') ||
      doc.querySelector('meta[property="og:image:secure_url"]') ||
      doc.querySelector('meta[name="twitter:image"]') ||
      doc.querySelector('meta[property="twitter:image"]') ||
      doc.querySelector('link[rel="image_src"]');

    const rawImg = (meta?.getAttribute('content') || meta?.getAttribute('href') || '').trim();
    if (!rawImg) {
      return { ok: false, status: 'miss' };
    }

    const resolvedImgUrl = new URL(rawImg, url).toString();
    if (!isCapturableUrl(resolvedImgUrl)) {
      return { ok: false, status: 'miss' };
    }

    const imgRes = await fetch(resolvedImgUrl, { signal: scoped.signal });
    if (!imgRes.ok) {
      return { ok: false, status: 'miss' };
    }

    const rawBlob = await imgRes.blob();
    if (rawBlob.size < 1024) {
      return { ok: false, status: 'miss' };
    }

    const compressed = await compressFetchedImageBlob(rawBlob);
    await putPreview({
      url,
      blob: compressed,
      source: 'og',
      status: 'captured',
      httpStatus: res.status,
    });
    return { ok: true, status: 'captured' };
  } catch {
    return { ok: false, status: 'miss' };
  } finally {
    scoped.cleanup();
  }
}

/**
 * Captura preview de um favorito de forma 100% silenciosa (sem abrir nenhuma janela).
 * Cascata para URLs públicas: mShots -> Thum.io -> Microlink -> og:image local.
 * Para URLs privadas/localhost: tenta apenas og:image local sem vazar URL externamente.
 * @param {string} url
 * @param {{ useRemoteScreenshot?: boolean, signal?: AbortSignal }} [options]
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function captureSingleScreenshot(url, options = {}) {
  if (!isCapturableUrl(url)) {
    return { ok: false, error: t('errNonCapturable') };
  }

  const useRemoteScreenshot = options.useRemoteScreenshot !== false;
  const signal = options.signal;
  const isPublic = isPublicCapturableUrl(url);

  if (useRemoteScreenshot && isPublic) {
    const remoteLayers = [fetchMshotsScreenshot, fetchThumIoScreenshot, fetchMicrolinkScreenshot];
    for (const fetchLayer of remoteLayers) {
      if (signal?.aborted) {
        return { ok: false, error: t('errCaptureCancelled') };
      }
      const result = await fetchLayer(url, signal);
      if (result?.blob) {
        await putPreview({
          url,
          blob: result.blob,
          source: result.source,
          status: 'captured',
          httpStatus: 200,
        });
        return { ok: true };
      }
    }
  }

  // Tenta og:image local (também usado para links privados/localhost ou quando serviço remoto está desativado)
  const ogResult = await tryFetchOgPreview(url, signal);
  if (ogResult.ok) {
    return { ok: true };
  }

  if (!isPublic) {
    return {
      ok: false,
      error: t('errLocalPrivateCapture'),
    };
  }

  await putPreview({ url, status: 'failed', source: 'screenshot' });
  return {
    ok: false,
    error: useRemoteScreenshot ? t('errCaptureGeneric') : t('errRemoteDisabled'),
  };
}

/**
 * Captura previews em lote silenciosamente com 3 workers concorrentes (zero janelas piscando).
 * @param {Array<{ id: string, title: string, url: string }>} bookmarks
 * @param {{
 *   useRemoteScreenshot?: boolean,
 *   signal?: AbortSignal,
 *   onItemStart?: (item: any, index: number, total: number) => void,
 *   onItemDone?: (item: any, result: { ok: boolean, error?: string }, index: number, total: number) => void
 * }} [options]
 */
export async function captureBatchScreenshots(bookmarks, options = {}) {
  const queue = bookmarks.filter((bm) => isCapturableUrl(bm.url));
  const total = queue.length;
  if (total === 0) return { captured: 0, failed: 0, cancelled: false };

  const concurrency = Math.min(3, total);
  let cursor = 0;
  let captured = 0;
  let failed = 0;

  async function worker() {
    while (cursor < total) {
      if (options.signal?.aborted) return;
      const index = cursor;
      cursor += 1;
      const item = queue[index];

      options.onItemStart?.(item, index, total);
      try {
        const res = await captureSingleScreenshot(item.url, {
          useRemoteScreenshot: options.useRemoteScreenshot,
          signal: options.signal,
        });
        if (options.signal?.aborted) return;
        if (res.ok) captured += 1;
        else failed += 1;
        options.onItemDone?.(item, res, index, total);
      } catch (err) {
        if (options.signal?.aborted) return;
        failed += 1;
        options.onItemDone?.(item, { ok: false, error: err?.message }, index, total);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  return {
    captured,
    failed,
    cancelled: Boolean(options.signal?.aborted),
  };
}

/**
 * Scanner sequencial (um por um) que percorre favoritos ainda sem preview e tenta gerar a imagem.
 * @param {Array<{ id: string, title: string, url: string }>} bookmarks
 * @param {{
 *   useRemoteScreenshot?: boolean,
 *   delayBetweenMs?: number,
 *   signal?: AbortSignal,
 *   onItemStart?: (item: any, index: number, total: number) => void,
 *   onItemDone?: (item: any, result: { ok: boolean, error?: string }, index: number, total: number) => void
 * }} [options]
 */
export async function scanMissingPreviewsSequentially(bookmarks, options = {}) {
  const seen = new Set();
  const queue = [];
  for (const bm of bookmarks) {
    if (!isCapturableUrl(bm.url) || seen.has(bm.url)) continue;
    seen.add(bm.url);
    queue.push(bm);
  }

  const total = queue.length;
  if (total === 0) return { captured: 0, failed: 0, total: 0, cancelled: false };

  const delayBetweenMs = options.delayBetweenMs ?? 350;
  let captured = 0;
  let failed = 0;

  for (let i = 0; i < total; i += 1) {
    if (options.signal?.aborted) break;
    const item = queue[i];
    options.onItemStart?.(item, i, total);

    try {
      const res = await captureSingleScreenshot(item.url, {
        useRemoteScreenshot: options.useRemoteScreenshot,
        signal: options.signal,
      });
      if (options.signal?.aborted) break;
      if (res.ok) captured += 1;
      else failed += 1;
      options.onItemDone?.(item, res, i, total);
    } catch (err) {
      if (err?.name === 'AbortError' && options.signal?.aborted) break;
      failed += 1;
      options.onItemDone?.(item, { ok: false, error: err?.message }, i, total);
    }

    if (i < total - 1 && !options.signal?.aborted && delayBetweenMs > 0) {
      try {
        await abortableSleep(delayBetweenMs, options.signal);
      } catch {
        break;
      }
    }
  }

  return {
    captured,
    failed,
    total,
    cancelled: Boolean(options.signal?.aborted),
  };
}

/**
 * Verifica integridade dos links (HTTP status) em lotes concorrentes curtos.
 * @param {Array<{ url: string }>} bookmarks
 * @param {{ signal?: AbortSignal, onProgress?: (done: number, total: number) => void }} [options]
 */
export async function verifyLinksHealth(bookmarks, options = {}) {
  const targets = bookmarks.filter((b) => isCapturableUrl(b.url));
  const total = targets.length;
  let done = 0;
  let broken = 0;
  const concurrency = 4;
  let cursor = 0;

  async function worker() {
    while (cursor < total) {
      if (options.signal?.aborted) return;
      const item = targets[cursor];
      cursor += 1;
      const scoped = createScopedController(6000, options.signal);
      try {
        let res = await fetch(item.url, { method: 'HEAD', signal: scoped.signal, redirect: 'follow' });
        if (res.status === 405 || res.status === 403) {
          res = await fetch(item.url, { method: 'GET', signal: scoped.signal, redirect: 'follow' });
        }
        if (res.status === 404 || res.status === 410 || res.status >= 500) {
          await putPreview({ url: item.url, status: 'broken', source: 'check', httpStatus: res.status });
          broken += 1;
        }
      } catch {
        if (!options.signal?.aborted) {
          await putPreview({ url: item.url, status: 'broken', source: 'check', httpStatus: 0 });
          broken += 1;
        }
      } finally {
        scoped.cleanup();
        done += 1;
        options.onProgress?.(done, total);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));
  return { checked: done, broken };
}
