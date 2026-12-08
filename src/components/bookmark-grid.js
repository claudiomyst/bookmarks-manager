import { createIcon, el, getChromeFaviconUrl } from '../utils/dom.js';
import { extractDomain, formatDate, isCapturableUrl } from '../utils/format.js';
import { getLanguage, t } from '../utils/i18n.js';

function createFaviconElement(url) {
  const src = isCapturableUrl(url) ? getChromeFaviconUrl(url, 32) : '';
  if (!src) {
    return el('span', { className: 'favicon-fallback' }, [createIcon('globe', 14)]);
  }

  const img = el('img', {
    className: 'favicon',
    src,
    alt: '',
    loading: 'lazy',
  });
  img.addEventListener('error', () => {
    const fallback = el('span', { className: 'favicon-fallback' }, [createIcon('globe', 14)]);
    img.replaceWith(fallback);
  });
  return img;
}

/**
 * Renderiza a área principal de favoritos (Grade ou Lista), separadores e estados vazios.
 * @param {HTMLElement} container
 * @param {{
 *   items: any[],
 *   viewMode: 'grid' | 'list',
 *   canReorder: boolean,
 *   viewType: string,
 *   searchQuery: string,
 *   previewsByUrl: Map<string, any>,
 *   capturingUrlSet: Set<string>,
 *   recentlyCapturedUrls: Set<string>,
 *   editingSeparatorId: string | null,
 *   onOpenBookmark: (bm: any) => void,
 *   onCaptureOne: (bm: any) => void,
 *   onEditBookmark: (bm: any) => void,
 *   onDeleteBookmark: (bm: any) => void,
 *   onStartRenameSeparator: (sepId: string | null) => void,
 *   onSaveRenameSeparator: (sep: any, newLabel: string) => void,
 *   onDeleteSeparator: (sep: any) => void,
 *   onReorderEntry: (draggedId: string, targetId: string, position: 'before' | 'after') => void,
 *   onNewBookmark: () => void,
 *   onNewFolder: () => void,
 *   onClearSearch: () => void,
 *   onSelectView: (viewType: string) => void,
 *   onVerifyLinks: () => void
 * }} props
 */
export function renderBookmarkContent(container, props) {
  const {
    items,
    viewMode,
    canReorder,
    viewType,
    searchQuery,
    previewsByUrl,
    capturingUrlSet,
    recentlyCapturedUrls,
    editingSeparatorId,
    onOpenBookmark,
    onCaptureOne,
    onEditBookmark,
    onDeleteBookmark,
    onStartRenameSeparator,
    onSaveRenameSeparator,
    onDeleteSeparator,
    onReorderEntry,
    onNewBookmark,
    onNewFolder,
    onClearSearch,
    onSelectView,
    onVerifyLinks,
  } = props;

  container.replaceChildren();

  if (items.length === 0) {
    container.appendChild(
      buildEmptyState({
        viewType,
        searchQuery,
        onNewBookmark,
        onNewFolder,
        onClearSearch,
        onSelectView,
        onVerifyLinks,
      })
    );
    return;
  }

  if (viewMode === 'list') {
    const listEl = el('div', { className: 'bookmark-list', role: 'list' });
    for (const entry of items) {
      if (entry.kind === 'separator') {
        listEl.appendChild(
          buildSeparatorRow(entry, {
            canReorder,
            isEditing: editingSeparatorId === entry.id,
            onStartRenameSeparator,
            onSaveRenameSeparator,
            onDeleteSeparator,
            onReorderEntry,
          })
        );
      } else {
        listEl.appendChild(
          buildListRow(entry, {
            preview: previewsByUrl.get(entry.url),
            isCapturing: capturingUrlSet.has(entry.url),
            canReorder,
            onOpenBookmark,
            onCaptureOne,
            onEditBookmark,
            onDeleteBookmark,
            onReorderEntry,
          })
        );
      }
    }
    container.appendChild(listEl);
    return;
  }

  const gridEl = el('section', {
    className: 'bookmark-grid',
    'aria-label': t('gridAria'),
  });

  for (const entry of items) {
    if (entry.kind === 'separator') {
      gridEl.appendChild(
        buildSeparatorRow(entry, {
          canReorder,
          isEditing: editingSeparatorId === entry.id,
          onStartRenameSeparator,
          onSaveRenameSeparator,
          onDeleteSeparator,
          onReorderEntry,
        })
      );
    } else {
      gridEl.appendChild(
        buildBookmarkCard(entry, {
          preview: previewsByUrl.get(entry.url),
          isCapturing: capturingUrlSet.has(entry.url),
          isJustCaptured: recentlyCapturedUrls.has(entry.url),
          canReorder,
          onOpenBookmark,
          onCaptureOne,
          onEditBookmark,
          onDeleteBookmark,
          onReorderEntry,
        })
      );
    }
  }

  container.appendChild(gridEl);
}

function wireDragDrop(element, entry, canReorder, onReorderEntry) {
  if (entry.kind === 'bookmark') {
    element.draggable = true;
    element.addEventListener('dragstart', (e) => {
      element.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('application/x-bm-bookmark', entry.id);
      if (canReorder) {
        e.dataTransfer.setData('application/x-bm-entry', entry.id);
      }
    });
  } else if (canReorder) {
    element.draggable = true;
    element.addEventListener('dragstart', (e) => {
      element.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('application/x-bm-entry', entry.id);
    });
  }

  element.addEventListener('dragend', () => {
    element.classList.remove('is-dragging', 'is-drop-before', 'is-drop-after');
  });

  if (!canReorder) return;

  element.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types?.includes('application/x-bm-entry')) return;
    e.preventDefault();
    const rect = element.getBoundingClientRect();
    const isBefore = e.clientX < rect.left + rect.width / 2;
    element.classList.toggle('is-drop-before', isBefore);
    element.classList.toggle('is-drop-after', !isBefore);
  });

  element.addEventListener('dragleave', () => {
    element.classList.remove('is-drop-before', 'is-drop-after');
  });

  element.addEventListener('drop', (e) => {
    const draggedId = e.dataTransfer?.getData('application/x-bm-entry');
    element.classList.remove('is-drop-before', 'is-drop-after');
    if (!draggedId || draggedId === entry.id) return;
    e.preventDefault();
    const rect = element.getBoundingClientRect();
    const position = e.clientX < rect.left + rect.width / 2 ? 'before' : 'after';
    onReorderEntry(draggedId, entry.id, position);
  });
}

function buildBookmarkCard(bm, opts) {
  const {
    preview,
    isCapturing,
    isJustCaptured,
    canReorder,
    onOpenBookmark,
    onCaptureOne,
    onEditBookmark,
    onDeleteBookmark,
    onReorderEntry,
  } = opts;

  const capturable = isCapturableUrl(bm.url);
  const cardClasses = ['card'];
  if (isJustCaptured) cardClasses.push('is-just-captured');

  const card = el('article', { className: cardClasses.join(' '), tabindex: '0' });
  wireDragDrop(card, bm, canReorder, onReorderEntry);

  // Alça de arrastar
  const dragPill = el('span', { className: 'hover-drag', title: t('dragCardTitle') }, [
    createIcon('grip', 11, { strokeWidth: 2.2 }),
    t('dragLabel'),
  ]);

  // Barra de ações rápidas
  const actionsBar = el('div', { className: 'hover-actions' }, [
    el(
      'button',
      {
        type: 'button',
        className: 'hover-act-btn primary',
        title: t('openSite'),
        'aria-label': `${t('openSite')}: ${bm.title}`,
        onClick: (e) => {
          e.stopPropagation();
          onOpenBookmark(bm);
        },
      },
      [createIcon('external-link', 12, { strokeWidth: 2.1 })]
    ),
    capturable
      ? el(
          'button',
          {
            type: 'button',
            className: 'hover-act-btn',
            title: t('recapturePreview'),
            'aria-label': `${t('recapturePreview')}: ${bm.title}`,
            onClick: (e) => {
              e.stopPropagation();
              onCaptureOne(bm);
            },
          },
          [createIcon('camera', 12)]
        )
      : null,
    el(
      'button',
      {
        type: 'button',
        className: 'hover-act-btn',
        title: t('editBookmark'),
        'aria-label': `${t('editBookmark')}: ${bm.title}`,
        onClick: (e) => {
          e.stopPropagation();
          onEditBookmark(bm);
        },
      },
      [createIcon('pencil', 12)]
    ),
    el(
      'button',
      {
        type: 'button',
        className: 'hover-act-btn danger',
        title: t('deleteBookmark'),
        'aria-label': `${t('deleteBookmark')}: ${bm.title}`,
        onClick: (e) => {
          e.stopPropagation();
          onDeleteBookmark(bm);
        },
      },
      [createIcon('trash', 12)]
    ),
  ]);

  // Área de preview
  const previewBox = el('div', {
    className: 'card-preview',
    onClick: () => onOpenBookmark(bm),
  });

  if (isCapturing) {
    previewBox.appendChild(
      el('div', { className: 'preview-shimmer' }, [
        createIcon('loader', 18, { className: 'spin' }),
        el('span', {}, [t('capturingCard')]),
      ])
    );
  } else if (preview?.status === 'captured' && preview.objectUrl) {
    previewBox.appendChild(
      el('img', {
        className: 'card-preview-img',
        src: preview.objectUrl,
        alt: `Preview de ${bm.title}`,
        loading: 'lazy',
      })
    );
  } else if (preview?.status === 'broken' || preview?.status === 'failed') {
    previewBox.appendChild(
      el('div', { className: 'uncaptured-box' }, [
        el('span', { className: 'preview-error-badge' }, [
          createIcon('alert-circle', 12),
          preview.httpStatus ? `HTTP ${preview.httpStatus}` : t('failedLoadLabel'),
        ]),
        capturable
          ? el(
              'button',
              {
                type: 'button',
                className: 'uncaptured-btn',
                onClick: (e) => {
                  e.stopPropagation();
                  onCaptureOne(bm);
                },
              },
              [createIcon('refresh-cw', 11), t('retryCapture')]
            )
          : null,
      ])
    );
  } else {
    const iconHolder = el('div', { className: 'uncaptured-icon' });
    if (capturable) {
      const favUrl = getChromeFaviconUrl(bm.url, 32);
      const favImg = el('img', { src: favUrl, alt: '' });
      favImg.addEventListener('error', () => {
        favImg.replaceWith(createIcon('globe', 18));
      });
      iconHolder.appendChild(favImg);
    } else {
      iconHolder.appendChild(createIcon('globe', 18));
    }

    previewBox.appendChild(
      el('div', { className: 'uncaptured-box' }, [
        iconHolder,
        el('span', { className: 'uncaptured-label' }, [
          capturable ? t('uncapturedLabel') : t('nonCapturableLabel'),
        ]),
        capturable
          ? el(
              'button',
              {
                type: 'button',
                className: 'uncaptured-btn',
                onClick: (e) => {
                  e.stopPropagation();
                  onCaptureOne(bm);
                },
              },
              [createIcon('camera', 11), t('captureNow')]
            )
          : null,
      ])
    );
  }

  // Rodapé do card
  const titleBtn = el(
    'button',
    {
      type: 'button',
      className: 'card-title card-title-link',
      title: bm.title,
      onClick: () => onOpenBookmark(bm),
    },
    [bm.title]
  );

  const footer = el('div', { className: 'card-footer' }, [
    el('div', { className: 'card-title-row' }, [createFaviconElement(bm.url), titleBtn]),
    el('div', { className: 'card-meta-row' }, [
      el('span', { className: 'card-domain', title: bm.url }, [extractDomain(bm.url)]),
      el('span', { className: 'card-date tnum' }, [formatDate(bm.dateAdded, getLanguage())]),
    ]),
  ]);

  card.append(dragPill, actionsBar, previewBox, footer);
  return card;
}

function buildListRow(bm, opts) {
  const {
    preview,
    isCapturing,
    canReorder,
    onOpenBookmark,
    onCaptureOne,
    onEditBookmark,
    onDeleteBookmark,
    onReorderEntry,
  } = opts;

  const capturable = isCapturableUrl(bm.url);
  const row = el('div', { className: 'list-row', role: 'listitem' });
  wireDragDrop(row, bm, canReorder, onReorderEntry);

  const thumb = el('div', { className: 'list-thumb' });
  if (isCapturing) {
    thumb.appendChild(createIcon('loader', 14, { className: 'spin' }));
  } else if (preview?.status === 'captured' && preview.objectUrl) {
    thumb.appendChild(el('img', { src: preview.objectUrl, alt: '' }));
  } else {
    thumb.appendChild(createFaviconElement(bm.url));
  }

  const main = el('div', { className: 'list-main' }, [
    el(
      'button',
      {
        type: 'button',
        className: 'card-title card-title-link',
        style: 'text-align:left;',
        onClick: () => onOpenBookmark(bm),
      },
      [bm.title]
    ),
    el('span', { className: 'list-url', title: bm.url }, [
      `${extractDomain(bm.url)} · ${bm.folderPath || ''} · ${formatDate(bm.dateAdded, getLanguage())}`,
    ]),
  ]);

  const actions = el('div', { className: 'list-actions' }, [
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn-icon',
        title: t('openSite'),
        'aria-label': t('openSite'),
        onClick: () => onOpenBookmark(bm),
      },
      [createIcon('external-link', 14)]
    ),
    capturable
      ? el(
          'button',
          {
            type: 'button',
            className: 'btn btn-icon',
            title: t('recapturePreview'),
            'aria-label': t('recapturePreview'),
            onClick: () => onCaptureOne(bm),
          },
          [createIcon('camera', 14)]
        )
      : null,
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn-icon',
        title: t('editBookmark'),
        'aria-label': t('editBookmark'),
        onClick: () => onEditBookmark(bm),
      },
      [createIcon('pencil', 14)]
    ),
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn-icon danger',
        title: t('deleteBookmark'),
        'aria-label': t('deleteBookmark'),
        onClick: () => onDeleteBookmark(bm),
      },
      [createIcon('trash', 14)]
    ),
  ]);

  row.append(thumb, main, actions);
  return row;
}

function buildSeparatorRow(sep, opts) {
  const {
    canReorder,
    isEditing,
    onStartRenameSeparator,
    onSaveRenameSeparator,
    onDeleteSeparator,
    onReorderEntry,
  } = opts;

  const row = el('div', { className: 'separator-row', role: 'separator' });
  wireDragDrop(row, sep, canReorder, onReorderEntry);

  const grip = el('span', { className: 'sep-grip', title: t('dragSeparator') }, [
    createIcon('grip', 13),
  ]);

  let labelControl;
  if (isEditing) {
    const input = el('input', {
      type: 'text',
      className: 'sep-inline-input',
      value: sep.label,
      'aria-label': t('separatorInputAria'),
    });
    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      onSaveRenameSeparator(sep, input.value);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      } else if (e.key === 'Escape') {
        committed = true;
        onStartRenameSeparator(null);
      }
    });
    input.addEventListener('blur', commit);
    queueMicrotask(() => {
      input.focus();
      input.select();
    });
    labelControl = input;
  } else {
    labelControl = el(
      'span',
      {
        className: 'sep-label',
        onDblclick: () => onStartRenameSeparator(sep.id),
      },
      [sep.label]
    );
  }

  const count = sep.sectionCount ?? 0;
  const unit = count === 1 ? t('itemSingular') : t('itemPlural');

  const meta = el('div', { className: 'sep-meta' }, [
    el('span', { className: 'sep-badge', title: t('separatorMarkerTitle') }, [
      t('separatorBadge'),
    ]),
    el('span', { className: 'tnum' }, [t('sectionItemsCount', { count, unit })]),
    el(
      'button',
      {
        type: 'button',
        className: 'sep-action-btn',
        title: t('renameSeparator'),
        'aria-label': `${t('renameSeparator')}: ${sep.label}`,
        onClick: () => onStartRenameSeparator(sep.id),
      },
      [createIcon('pencil', 12)]
    ),
    el(
      'button',
      {
        type: 'button',
        className: 'sep-action-btn danger',
        title: t('deleteSeparator'),
        'aria-label': `${t('deleteSeparator')}: ${sep.label}`,
        onClick: () => onDeleteSeparator(sep),
      },
      [createIcon('x', 12)]
    ),
  ]);

  row.append(grip, labelControl, el('span', { className: 'sep-line' }), meta);
  return row;
}

function buildEmptyState({
  viewType,
  searchQuery,
  onNewBookmark,
  onNewFolder,
  onClearSearch,
  onSelectView,
  onVerifyLinks,
}) {
  if (searchQuery) {
    return el('div', { className: 'empty-state' }, [
      el('div', { className: 'empty-icon' }, [createIcon('search', 24)]),
      el('h2', { className: 'empty-title' }, [t('emptySearchTitle', { query: searchQuery })]),
      el('p', { className: 'empty-desc' }, [t('emptySearchDesc')]),
      el('div', { className: 'empty-actions' }, [
        el('button', { type: 'button', className: 'btn btn-primary', onClick: onClearSearch }, [
          t('clearSearch'),
        ]),
      ]),
    ]);
  }

  if (viewType === 'uncaptured') {
    return el('div', { className: 'empty-state' }, [
      el('div', { className: 'empty-icon' }, [createIcon('check', 24)]),
      el('h2', { className: 'empty-title' }, [t('emptyUncapturedTitle')]),
      el('p', { className: 'empty-desc' }, [t('emptyUncapturedDesc')]),
      el('div', { className: 'empty-actions' }, [
        el(
          'button',
          { type: 'button', className: 'btn btn-primary', onClick: () => onSelectView('all') },
          [t('backToAll')]
        ),
      ]),
    ]);
  }

  if (viewType === 'broken') {
    return el('div', { className: 'empty-state' }, [
      el('div', { className: 'empty-icon' }, [createIcon('globe', 24)]),
      el('h2', { className: 'empty-title' }, [t('emptyBrokenTitle')]),
      el('p', { className: 'empty-desc' }, [t('emptyBrokenDesc')]),
      el('div', { className: 'empty-actions' }, [
        el('button', { type: 'button', className: 'btn btn-primary', onClick: onVerifyLinks }, [
          t('verifyLinksNow'),
        ]),
      ]),
    ]);
  }

  return el('div', { className: 'empty-state' }, [
    el('div', { className: 'empty-icon' }, [createIcon('bookmark', 24)]),
    el('h2', { className: 'empty-title' }, [t('emptyFolderTitle')]),
    el('p', { className: 'empty-desc' }, [t('emptyFolderDesc')]),
    el('div', { className: 'empty-actions' }, [
      el('button', { type: 'button', className: 'btn btn-primary', onClick: onNewBookmark }, [
        createIcon('plus', 14),
        t('newBookmark'),
      ]),
      el('button', { type: 'button', className: 'btn btn-secondary', onClick: onNewFolder }, [
        createIcon('folder-plus', 14),
        t('newFolder'),
      ]),
    ]),
  ]);
}
