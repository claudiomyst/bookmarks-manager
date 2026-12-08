export const SEPARATOR_URL_PREFIX = 'about:blank#bm-sep-';

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escapa caracteres HTML especiais para prevenir XSS.
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Valida e normaliza uma URL informada pelo usuário para favoritos.
 * Aceita apenas http:// e https://.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, normalizedUrl: string, error: string }}
 */
export function validateBookmarkUrl(rawUrl) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Informe a URL do site.',
      errorKey: 'errUrlEmpty',
    };
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Por segurança, informe uma URL iniciada com http:// ou https://.',
      errorKey: 'errUrlUnsafe',
    };
  }

  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        normalizedUrl: '',
        error: 'A URL deve usar o protocolo http:// ou https://.',
        errorKey: 'errUrlProtocol',
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      if (parsed.hostname !== 'localhost') {
        return {
          valid: false,
          normalizedUrl: '',
          error: 'Informe um domínio válido (ex.: https://exemplo.com.br).',
          errorKey: 'errUrlDomain',
        };
      }
    }
    return { valid: true, normalizedUrl: parsed.toString(), error: '', errorKey: '' };
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'URL inválida. Verifique o endereço digitado.',
      errorKey: 'errUrlInvalid',
    };
  }
}

/**
 * Verifica se a URL pode ter screenshot capturado (apenas http/https reais).
 * @param {string} url
 * @returns {boolean}
 */
export function isCapturableUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Verifica se a URL é pública e segura para envio a serviços silenciosos de screenshot.
 * Bloqueia localhost, redes locais (.local/.internal) e faixas de IP privadas (RFC1918/loopback).
 * @param {string} url
 * @returns {boolean}
 */
export function isPublicCapturableUrl(url) {
  if (!isCapturableUrl(url)) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!host) return false;

    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.localhost') ||
      host.endsWith('.internal') ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return false;
    }

    if (!host.includes('.')) {
      return false;
    }

    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const a = Number(ipv4[1]);
      const b = Number(ipv4[2]);
      if (a === 127 || a === 10 || a === 0) return false;
      if (a === 192 && b === 168) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 169 && b === 254) return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Extrai o domínio amigável de uma URL para exibição no card.
 * @param {string} url
 * @returns {string}
 */
export function extractDomain(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.hostname.replace(/^www\./i, '');
    }
    return `${parsed.protocol}//${parsed.hostname || parsed.pathname}`.slice(0, 40);
  } catch {
    return String(url).slice(0, 40);
  }
}

/**
 * Formata timestamp conforme o idioma ativo (dd/mm/aaaa em pt-BR ou MM/DD/YYYY em en-US).
 * @param {number} timestampMs
 * @param {string} [locale]
 * @returns {string}
 */
export function formatDate(timestampMs, locale = 'pt-BR') {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return '—';
  const isPt = locale !== 'en-US';
  try {
    return new Intl.DateTimeFormat(isPt ? 'pt-BR' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      ...(isPt ? { timeZone: 'America/Sao_Paulo' } : {}),
    }).format(new Date(timestampMs));
  } catch {
    const d = new Date(timestampMs);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return isPt ? `${dd}/${mm}/${yyyy}` : `${mm}/${dd}/${yyyy}`;
  }
}

/**
 * Formata timestamp em dd/mm/aaaa no fuso America/Sao_Paulo.
 * @param {number} timestampMs
 * @returns {string}
 */
export function formatDatePtBr(timestampMs) {
  return formatDate(timestampMs, 'pt-BR');
}

/**
 * Formata tamanho em bytes conforme o idioma (vírgula decimal em pt-BR, ponto em en-US).
 * @param {number} bytes
 * @param {string} [locale]
 * @returns {string}
 */
export function formatBytes(bytes, locale = 'pt-BR') {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safe === 0) return '0 B';
  if (safe < 1024) return `${Math.round(safe)} B`;
  if (safe < 1024 * 1024) {
    return `${Math.round(safe / 1024)} KB`;
  }
  const raw = (safe / (1024 * 1024)).toFixed(1);
  const formatted = locale === 'en-US' ? raw : raw.replace('.', ',');
  return `${formatted} MB`;
}

/**
 * Formata tamanho em bytes para padrão pt-BR com vírgula decimal.
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytesPtBr(bytes) {
  return formatBytes(bytes, 'pt-BR');
}

/**
 * Detecta se um nó da árvore de favoritos é um separador compatível com o Chrome.
 * @param {{ url?: string, title?: string }} node
 * @returns {boolean}
 */
export function isSeparatorNode(node) {
  if (!node || !node.url) return false;
  if (node.url.startsWith(SEPARATOR_URL_PREFIX)) return true;
  const title = String(node.title ?? '').trim();
  return /^─{2,}\s*.+?\s*─{2,}$/.test(title) || /^─{4,}$/.test(title);
}

/**
 * Formata o título do marcador separador no padrão compatível com o Chrome.
 * @param {string} label
 * @returns {string}
 */
export function formatSeparatorTitle(label) {
  const clean = String(label ?? '').replace(/─+/g, '').trim() || 'Seção';
  return `──── ${clean} ────`;
}

/**
 * Extrai o rótulo legível de um separador.
 * @param {string} title
 * @returns {string}
 */
export function parseSeparatorLabel(title) {
  const clean = String(title ?? '').replace(/^─+\s*/, '').replace(/\s*─+$/, '').trim();
  return clean || 'Seção';
}

/**
 * Gera uma URL técnica inerte e única para salvar separadores na API chrome.bookmarks.
 * @returns {string}
 */
export function buildSeparatorUrl() {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${SEPARATOR_URL_PREFIX}${Date.now()}-${rand}`;
}
