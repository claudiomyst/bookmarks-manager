import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildSeparatorUrl,
  escapeHtml,
  extractDomain,
  formatBytes,
  formatBytesPtBr,
  formatDate,
  formatDatePtBr,
  formatSeparatorTitle,
  isCapturableUrl,
  isPublicCapturableUrl,
  isSeparatorNode,
  parseSeparatorLabel,
  validateBookmarkUrl,
} from '../src/utils/format.js';
import { getLanguage, setLanguage, t, TRANSLATIONS } from '../src/utils/i18n.js';
import { filterBookmarksByQuery, paginateFolderEntries } from '../src/utils/pagination.js';

test('validateBookmarkUrl aceita http/https e normaliza domínios sem protocolo', () => {
  assert.deepEqual(validateBookmarkUrl('https://github.com/vercel/next.js'), {
    valid: true,
    normalizedUrl: 'https://github.com/vercel/next.js',
    error: '',
    errorKey: '',
  });

  const autoHttps = validateBookmarkUrl('tailwindcss.com/docs');
  assert.equal(autoHttps.valid, true);
  assert.equal(autoHttps.normalizedUrl, 'https://tailwindcss.com/docs');

  const localhost = validateBookmarkUrl('http://localhost:4300');
  assert.equal(localhost.valid, true);
  assert.equal(localhost.normalizedUrl, 'http://localhost:4300/');
});

test('validateBookmarkUrl rejeita URLs vazias ou protocolos inseguros', () => {
  const emptyRes = validateBookmarkUrl('');
  assert.equal(emptyRes.valid, false);
  assert.equal(emptyRes.errorKey, 'errUrlEmpty');

  const jsRes = validateBookmarkUrl('javascript:alert(1)');
  assert.equal(jsRes.valid, false);
  assert.equal(jsRes.errorKey, 'errUrlUnsafe');

  assert.equal(validateBookmarkUrl('data:text/html,<script>').valid, false);
  assert.equal(validateBookmarkUrl('file:///C:/Windows').valid, false);
});

test('isCapturableUrl, isPublicCapturableUrl e extractDomain diferenciam links públicos, privados e internos', () => {
  assert.equal(isCapturableUrl('https://www.doop.design/canvas'), true);
  assert.equal(isCapturableUrl('chrome://settings'), false);
  assert.equal(isCapturableUrl('about:blank#bm-sep-1'), false);

  assert.equal(isPublicCapturableUrl('https://github.com/vercel/next.js'), true);
  assert.equal(isPublicCapturableUrl('http://example.org'), true);
  assert.equal(isPublicCapturableUrl('http://localhost:3000'), false);
  assert.equal(isPublicCapturableUrl('http://127.0.0.1:8080'), false);
  assert.equal(isPublicCapturableUrl('http://192.168.1.10'), false);
  assert.equal(isPublicCapturableUrl('http://10.0.0.1'), false);
  assert.equal(isPublicCapturableUrl('http://172.16.0.5'), false);
  assert.equal(isPublicCapturableUrl('http://intranet.local'), false);
  assert.equal(isPublicCapturableUrl('http://[::1]:4300'), false);
  assert.equal(isPublicCapturableUrl('chrome://settings'), false);

  assert.equal(extractDomain('https://www.postgresql.org/docs/'), 'postgresql.org');
  assert.equal(extractDomain('https://docs.stripe.com/api'), 'docs.stripe.com');
});

test('separadores compatíveis com o Chrome são formatados, detectados e extraídos', () => {
  const title = formatSeparatorTitle('Documentação & Ferramentas');
  assert.equal(title, '──── Documentação & Ferramentas ────');
  assert.equal(parseSeparatorLabel(title), 'Documentação & Ferramentas');

  const sepUrl = buildSeparatorUrl();
  assert.equal(isSeparatorNode({ title, url: sepUrl }), true);
  assert.equal(isSeparatorNode({ title: '──── Seção ────', url: 'https://example.com' }), true);
  assert.equal(isSeparatorNode({ title: 'GitHub', url: 'https://github.com' }), false);
});

test('escapeHtml neutraliza payloads XSS', () => {
  assert.equal(
    escapeHtml('<script>alert("xss")</script> & \'teste\''),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;teste&#39;'
  );
});

test('formatDate e formatBytes suportam pt-BR e en-US', () => {
  const ts = Date.UTC(2026, 11, 7, 15, 0, 0);
  assert.equal(formatDatePtBr(ts), '07/12/2026');
  assert.equal(formatDate(ts, 'en-US'), '12/07/2026');

  assert.equal(formatBytesPtBr(0), '0 B');
  assert.equal(formatBytesPtBr(512 * 1024), '512 KB');
  assert.equal(formatBytesPtBr(18.4 * 1024 * 1024), '18,4 MB');
  assert.equal(formatBytes(18.4 * 1024 * 1024, 'en-US'), '18.4 MB');
});

test('i18n possui paridade exata de chaves entre pt-BR e en-US e alterna corretamente', () => {
  const ptKeys = Object.keys(TRANSLATIONS['pt-BR']).sort();
  const enKeys = Object.keys(TRANSLATIONS['en-US']).sort();
  assert.deepEqual(enKeys, ptKeys);

  setLanguage('pt-BR');
  assert.equal(getLanguage(), 'pt-BR');
  assert.equal(t('scanMissing', { count: 12 }), 'Escanear faltantes (12)');

  setLanguage('en-US');
  assert.equal(getLanguage(), 'en-US');
  assert.equal(t('scanMissing', { count: 12 }), 'Scan missing (12)');

  setLanguage('invalid');
  assert.equal(getLanguage(), 'pt-BR');
});

test('paginateFolderEntries pagina de 10, 25 e 50 mantendo separadores sem consumir vagas', () => {
  const entries = [
    { kind: 'separator', id: 's1', label: 'Bloco 1' },
    ...Array.from({ length: 5 }, (_, i) => ({ kind: 'bookmark', id: `b${i + 1}`, title: `Item ${i + 1}` })),
    { kind: 'separator', id: 's2', label: 'Bloco 2' },
    ...Array.from({ length: 30 }, (_, i) => ({ kind: 'bookmark', id: `b${i + 6}`, title: `Item ${i + 6}` })),
  ];

  const page1 = paginateFolderEntries(entries, 1, 10);
  assert.equal(page1.totalBookmarks, 35);
  assert.equal(page1.totalPages, 4);
  assert.equal(page1.startIndex, 1);
  assert.equal(page1.endIndex, 10);
  assert.equal(page1.items.filter((x) => x.kind === 'bookmark').length, 10);
  assert.equal(page1.items[0].id, 's1');
  assert.equal(page1.items[0].sectionCount, 5);
  assert.equal(page1.items[6].id, 's2');
  assert.equal(page1.items[6].sectionCount, 5);

  const page25 = paginateFolderEntries(entries, 1, 25);
  assert.equal(page25.totalPages, 2);
  assert.equal(page25.startIndex, 1);
  assert.equal(page25.endIndex, 25);
  assert.equal(page25.items.filter((x) => x.kind === 'bookmark').length, 25);

  const page25p2 = paginateFolderEntries(entries, 2, 25);
  assert.equal(page25p2.startIndex, 26);
  assert.equal(page25p2.endIndex, 35);
  assert.equal(page25p2.items.filter((x) => x.kind === 'bookmark').length, 10);

  const page50 = paginateFolderEntries(entries, 1, 50);
  assert.equal(page50.totalPages, 1);
  assert.equal(page50.items.filter((x) => x.kind === 'bookmark').length, 35);

  const invalidSize = paginateFolderEntries(entries, 1, 20);
  assert.equal(invalidSize.items.filter((x) => x.kind === 'bookmark').length, 10);
});

test('filterBookmarksByQuery ignora acentos e caixa alta/baixa', () => {
  const list = [
    { title: 'Documentação PostgreSQL', url: 'https://postgresql.org', folderPath: 'Desenvolvimento' },
    { title: 'Referências UI', url: 'https://lucide.dev', folderPath: 'Design' },
  ];
  assert.equal(filterBookmarksByQuery(list, 'documentacao').length, 1);
  assert.equal(filterBookmarksByQuery(list, 'DESIGN').length, 1);
  assert.equal(filterBookmarksByQuery(list, 'postgresql.org').length, 1);
  assert.equal(filterBookmarksByQuery(list, 'inexistente').length, 0);
});
