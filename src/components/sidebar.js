import { createIcon, el } from '../utils/dom.js';
import { formatBytes } from '../utils/format.js';
import { getLanguage, t } from '../utils/i18n.js';

/**
 * Renderiza toda a barra lateral: filtros rápidos, árvore de pastas e card de cache IndexedDB.
 * @param {HTMLElement} container
 * @param {{
 *   viewType: 'folder' | 'all' | 'uncaptured' | 'broken',
 *   activeFolderId: string,
 *   treeData: any,
 *   expandedIds: Set<string>,
 *   counts: { total: number, uncaptured: number, broken: number, captured: number, totalCapturable: number, totalBytes: number },
 *   isScanning?: boolean,
 *   isBusy?: boolean,
 *   onSelectView: (viewType: string, folderId?: string) => void,
 *   onToggleExpand: (folderId: string) => void,
 *   onCreateFolder: (parentId?: string) => void,
 *   onRenameFolder: (folder: any) => void,
 *   onDeleteFolder: (folder: any) => void,
 *   onDropBookmarkToFolder: (bookmarkId: string, folderId: string) => void,
 *   onScanMissing: () => void,
 *   onStopScan: () => void
 * }} props
 */
export function renderSidebar(container, props) {
  const {
    viewType,
    activeFolderId,
    treeData,
    expandedIds,
    counts,
    isScanning = false,
    isBusy = false,
    onSelectView,
    onToggleExpand,
    onCreateFolder,
    onRenameFolder,
    onDeleteFolder,
    onDropBookmarkToFolder,
    onScanMissing,
    onStopScan,
  } = props;

  container.replaceChildren();

  // Filtros rápidos
  const smartNav = el('nav', { className: 'nav-group', 'aria-label': t('quickFiltersLabel') }, [
    el(
      'button',
      {
        type: 'button',
        className: `nav-item ${viewType === 'all' ? 'active' : ''}`,
        'aria-current': viewType === 'all' ? 'page' : null,
        onClick: () => onSelectView('all'),
      },
      [
        el('span', { className: 'nav-item-left' }, [
          createIcon('bookmark', 15),
          el('span', { className: 'nav-item-label' }, [t('allBookmarks')]),
        ]),
        el('span', { className: 'nav-count tnum' }, [String(counts.total)]),
      ]
    ),
    el(
      'button',
      {
        type: 'button',
        className: `nav-item ${viewType === 'uncaptured' ? 'active' : ''}`,
        'aria-current': viewType === 'uncaptured' ? 'page' : null,
        onClick: () => onSelectView('uncaptured'),
      },
      [
        el('span', { className: 'nav-item-left' }, [
          el('span', { className: 'status-dot dot-amber', 'aria-hidden': 'true' }),
          el('span', { className: 'nav-item-label' }, [t('withoutPreview')]),
        ]),
        el('span', { className: 'nav-count tnum' }, [String(counts.uncaptured)]),
      ]
    ),
    el(
      'button',
      {
        type: 'button',
        className: `nav-item ${viewType === 'broken' ? 'active' : ''}`,
        'aria-current': viewType === 'broken' ? 'page' : null,
        onClick: () => onSelectView('broken'),
      },
      [
        el('span', { className: 'nav-item-left' }, [
          el('span', { className: 'status-dot dot-red', 'aria-hidden': 'true' }),
          el('span', { className: 'nav-item-label' }, [t('brokenLinks')]),
        ]),
        el('span', { className: 'nav-count tnum' }, [String(counts.broken)]),
      ]
    ),
  ]);

  const divider = el('div', { className: 'sidebar-divider', role: 'separator' });

  const sectionHeader = el('div', { className: 'sidebar-section-header' }, [
    el('span', { className: 'sidebar-section-title' }, [t('chromeFolders')]),
    el(
      'button',
      {
        type: 'button',
        className: 'mini-icon-btn',
        title: t('newFolder'),
        'aria-label': t('newFolder'),
        onClick: () => onCreateFolder(activeFolderId || '1'),
      },
      [createIcon('plus', 13, { strokeWidth: 2.2 })]
    ),
  ]);

  const treeContainer = el('nav', { className: 'nav-group', 'aria-label': t('chromeFolders') });

  function renderFolderBranch(folderId) {
    const folder = treeData.foldersById.get(folderId);
    if (!folder) return;

    const hasChildren = folder.childFolderIds.length > 0;
    const isExpanded = expandedIds.has(folder.id);
    const isActive = viewType === 'folder' && activeFolderId === folder.id;

    const chevronSlot = hasChildren
      ? el(
          'span',
          {
            className: 'chevron-btn',
            role: 'button',
            tabindex: '0',
            'aria-label': isExpanded ? t('collapseSubfolders') : t('expandSubfolders'),
            'aria-expanded': String(isExpanded),
            onClick: (e) => {
              e.stopPropagation();
              onToggleExpand(folder.id);
            },
            onKeydown: (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onToggleExpand(folder.id);
              }
            },
          },
          [createIcon(isExpanded ? 'chevron-down' : 'chevron-right', 12, { strokeWidth: 2.2 })]
        )
      : el('span', { className: 'chevron-btn', 'aria-hidden': 'true' });

    const folderIconName = folder.id === '3' ? 'smartphone' : 'folder';
    const folderIcon = createIcon(folderIconName, 14, {
      fill: isActive ? 'var(--color-folder-active-fill)' : 'none',
    });

    const itemBtn = el(
      'button',
      {
        type: 'button',
        className: `tree-item ${isActive ? 'active' : ''}`,
        style: `padding-left: ${6 + folder.depth * 14}px`,
        'aria-current': isActive ? 'page' : null,
        onClick: () => onSelectView('folder', folder.id),
        onDragover: (e) => {
          if (e.dataTransfer?.types?.includes('application/x-bm-bookmark')) {
            e.preventDefault();
            itemBtn.classList.add('drag-over');
          }
        },
        onDragleave: () => {
          itemBtn.classList.remove('drag-over');
        },
        onDrop: (e) => {
          itemBtn.classList.remove('drag-over');
          const bookmarkId = e.dataTransfer?.getData('application/x-bm-bookmark');
          if (bookmarkId) {
            e.preventDefault();
            onDropBookmarkToFolder(bookmarkId, folder.id);
          }
        },
      },
      [
        el('span', { className: 'tree-left' }, [
          chevronSlot,
          folderIcon,
          el('span', { className: 'nav-item-label' }, [folder.title]),
        ]),
        el('span', { className: 'nav-count tnum' }, [String(folder.totalBookmarkCount)]),
      ]
    );

    const rowChildren = [itemBtn];

    if (!folder.isSystemFolder) {
      const actionsWrap = el(
        'div',
        {
          className: 'tree-folder-actions',
          style: 'position:absolute; right:6px;',
        },
        [
          el(
            'button',
            {
              type: 'button',
              className: 'sep-action-btn',
              title: t('renameFolder'),
              'aria-label': `${t('renameFolder')}: ${folder.title}`,
              onClick: (e) => {
                e.stopPropagation();
                onRenameFolder(folder);
              },
            },
            [createIcon('pencil', 12)]
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'sep-action-btn danger',
              title: t('deleteFolder'),
              'aria-label': `${t('deleteFolder')}: ${folder.title}`,
              onClick: (e) => {
                e.stopPropagation();
                onDeleteFolder(folder);
              },
            },
            [createIcon('trash', 12)]
          ),
        ]
      );
      rowChildren.push(actionsWrap);
    }

    treeContainer.appendChild(el('div', { className: 'tree-row' }, rowChildren));

    if (hasChildren && isExpanded) {
      for (const childId of folder.childFolderIds) {
        renderFolderBranch(childId);
      }
    }
  }

  for (const rootId of treeData.rootChildren) {
    renderFolderBranch(rootId);
  }

  const scrollWrap = el('div', { className: 'sidebar-scroll' }, [
    smartNav,
    divider,
    sectionHeader,
    treeContainer,
  ]);

  const pct =
    counts.totalCapturable > 0
      ? Math.min(100, Math.round((counts.captured / counts.totalCapturable) * 100))
      : 0;

  let scannerBtn = null;
  if (isScanning) {
    scannerBtn = el(
      'button',
      {
        type: 'button',
        className: 'btn btn-secondary cache-scan-btn',
        onClick: onStopScan,
      },
      [createIcon('loader', 13, { className: 'spin' }), t('stopScan')]
    );
  } else if (counts.uncaptured > 0) {
    scannerBtn = el(
      'button',
      {
        type: 'button',
        className: 'btn btn-accent-soft cache-scan-btn tnum',
        disabled: isBusy,
        onClick: onScanMissing,
      },
      [createIcon('camera', 13), t('scanMissing', { count: counts.uncaptured })]
    );
  }

  const cacheCard = el('div', { className: 'cache-card' }, [
    el('div', { className: 'cache-header' }, [
      el('span', { className: 'cache-title' }, [t('previewCache')]),
      el('span', { className: 'cache-ratio tnum' }, [
        `${counts.captured} / ${counts.totalCapturable}`,
      ]),
    ]),
    el(
      'div',
      {
        className: 'progress-track',
        role: 'progressbar',
        'aria-valuenow': String(pct),
        'aria-valuemin': '0',
        'aria-valuemax': '100',
      },
      [el('div', { className: 'progress-fill', style: `width: ${pct}%` })]
    ),
    el('div', { className: 'cache-meta' }, [
      el('span', { className: 'tnum' }, [
        `${formatBytes(counts.totalBytes, getLanguage())} ${t('localLabel')}`,
      ]),
      el('span', {}, ['IndexedDB']),
    ]),
    scannerBtn,
  ]);

  container.append(scrollWrap, cacheCard);
}
