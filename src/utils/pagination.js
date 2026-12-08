/**
 * Normaliza texto para busca insensível a maiúsculas e acentos.
 * @param {string} value
 * @returns {string}
 */
function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Filtra lista de favoritos por termo de pesquisa em título, URL ou caminho da pasta.
 * @template T
 * @param {Array<T & { title?: string, url?: string, folderPath?: string }>} bookmarks
 * @param {string} query
 * @returns {T[]}
 */
export function filterBookmarksByQuery(bookmarks, query) {
  const needle = normalizeText(query);
  if (!needle) return bookmarks;
  return bookmarks.filter((item) => {
    const haystack = normalizeText(`${item.title ?? ''} ${item.url ?? ''} ${item.folderPath ?? ''}`);
    return haystack.includes(needle);
  });
}

export const ALLOWED_PAGE_SIZES = [10, 25, 50];

/**
 * Pagina entradas de uma pasta (favoritos + separadores) contando apenas favoritos reais no limite (10, 25 ou 50).
 * Separadores antes/entre favoritos da página atual são mantidos e anotados com a contagem do bloco na página.
 * @template T
 * @param {Array<T & { kind: 'bookmark' | 'separator', id: string }>} entries
 * @param {number} requestedPage
 * @param {number} pageSize
 * @returns {{
 *   items: Array<T & { kind: 'bookmark' | 'separator', sectionCount?: number }>,
 *   page: number,
 *   totalPages: number,
 *   totalBookmarks: number,
 *   startIndex: number,
 *   endIndex: number
 * }}
 */
export function paginateFolderEntries(entries, requestedPage, pageSize) {
  const size = ALLOWED_PAGE_SIZES.includes(pageSize) ? pageSize : 10;
  const bookmarkIndices = [];
  for (let i = 0; i < entries.length; i += 1) {
    if (entries[i].kind === 'bookmark') {
      bookmarkIndices.push(i);
    }
  }

  const totalBookmarks = bookmarkIndices.length;
  const totalPages = Math.max(1, Math.ceil(totalBookmarks / size));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage || 1)), totalPages);

  if (totalBookmarks === 0) {
    // Se a pasta só tem separadores, mostra na página 1 para permitir remoção/edição
    const onlySeparators = entries.filter((e) => e.kind === 'separator').map((s) => ({ ...s, sectionCount: 0 }));
    return {
      items: page === 1 ? onlySeparators : [],
      page,
      totalPages,
      totalBookmarks: 0,
      startIndex: 0,
      endIndex: 0,
    };
  }

  const startBmOffset = (page - 1) * size;
  const endBmOffset = Math.min(startBmOffset + size, totalBookmarks) - 1;
  const firstEntryIdx = bookmarkIndices[startBmOffset];
  const lastEntryIdx = bookmarkIndices[endBmOffset];

  // Inclui o separador imediatamente anterior ao primeiro favorito da página, se houver
  let sliceStart = firstEntryIdx;
  if (sliceStart > 0 && entries[sliceStart - 1].kind === 'separator') {
    sliceStart -= 1;
  }

  // Na última página, inclui separadores finais restantes após o último favorito
  let sliceEnd = lastEntryIdx;
  if (page === totalPages) {
    while (sliceEnd + 1 < entries.length && entries[sliceEnd + 1].kind === 'separator') {
      sliceEnd += 1;
    }
  }

  const rawSlice = entries.slice(sliceStart, sliceEnd + 1);

  // Calcula quantos favoritos pertencem a cada separador dentro da fatia visível
  const items = rawSlice.map((entry) => ({ ...entry }));
  for (let i = 0; i < items.length; i += 1) {
    if (items[i].kind === 'separator') {
      let count = 0;
      for (let j = i + 1; j < items.length && items[j].kind === 'bookmark'; j += 1) {
        count += 1;
      }
      items[i].sectionCount = count;
    }
  }

  return {
    items,
    page,
    totalPages,
    totalBookmarks,
    startIndex: startBmOffset + 1,
    endIndex: endBmOffset + 1,
  };
}
