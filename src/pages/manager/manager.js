import { renderBookmarkContent } from '../../components/bookmark-grid.js';
import {
  openBookmarkModal,
  openConfirmDeleteModal,
  openFolderModal,
  openSeparatorModal,
  openSettingsModal,
} from '../../components/modals.js';
import { renderSidebar } from '../../components/sidebar.js';
import { showToast } from '../../components/toast.js';
import {
  createBookmark,
  createFolder,
  createSeparator,
  getTreeData,
  moveBookmark,
  removeBookmark,
  removeFolderTree,
  renameFolder,
  renameSeparator,
  subscribeBookmarkChanges,
  updateBookmark,
} from '../../services/bookmarks-service.js';
import {
  captureBatchScreenshots,
  captureSingleScreenshot,
  scanMissingPreviewsSequentially,
  tryFetchOgPreview,
  verifyLinksHealth,
} from '../../services/capture-service.js';
import { clearAllPreviews, getAllPreviewsSummary } from '../../services/preview-db.js';
import { loadSettings, saveSettings } from '../../services/storage-service.js';
import { createIcon, el } from '../../utils/dom.js';
import { isCapturableUrl } from '../../utils/format.js';
import { setLanguage, t } from '../../utils/i18n.js';
import { filterBookmarksByQuery, paginateFolderEntries } from '../../utils/pagination.js';

const dom = {
  mobileMenuBtn: document.getElementById('mobile-menu-btn'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  sidebar: document.getElementById('sidebar'),
  brandMark: document.getElementById('brand-mark'),
  searchIconSlot: document.getElementById('search-icon-slot'),
  labelSearchSr: document.getElementById('label-search-sr'),
  searchInput: document.getElementById('search-input'),
  searchClearBtn: document.getElementById('search-clear-btn'),
  btnNewFolder: document.getElementById('btn-new-folder'),
  iconNewFolder: document.getElementById('icon-new-folder'),
  labelNewFolder: document.getElementById('label-new-folder'),
  btnNewBookmark: document.getElementById('btn-new-bookmark'),
  iconNewBookmark: document.getElementById('icon-new-bookmark'),
  labelNewBookmark: document.getElementById('label-new-bookmark'),
  btnThemeToggle: document.getElementById('btn-theme-toggle'),
  iconTheme: document.getElementById('icon-theme'),
  labelTheme: document.getElementById('label-theme'),
  btnSettings: document.getElementById('btn-settings'),
  breadcrumb: document.getElementById('breadcrumb'),
  workspaceTitle: document.getElementById('workspace-title'),
  workspaceCount: document.getElementById('workspace-count'),
  labelSyncPill: document.getElementById('label-sync-pill'),
  btnSize10: document.getElementById('btn-size-10'),
  btnSize25: document.getElementById('btn-size-25'),
  btnSize50: document.getElementById('btn-size-50'),
  btnViewGrid: document.getElementById('btn-view-grid'),
  btnViewList: document.getElementById('btn-view-list'),
  cardSizeGroup: document.getElementById('card-size-group'),
  btnCardCompact: document.getElementById('btn-card-compact'),
  btnCardMedium: document.getElementById('btn-card-medium'),
  btnCardLarge: document.getElementById('btn-card-large'),
  btnAddSeparator: document.getElementById('btn-add-separator'),
  btnCapturePage: document.getElementById('btn-capture-page'),
  captureBanner: document.getElementById('capture-banner'),
  captureBannerSpinner: document.getElementById('capture-banner-spinner'),
  captureBannerText: document.getElementById('capture-banner-text'),
  captureBannerFill: document.getElementById('capture-banner-fill'),
  btnCancelCapture: document.getElementById('btn-cancel-capture'),
  contentArea: document.getElementById('content-area'),
  paginationBar: document.getElementById('pagination-bar'),
  toastStack: document.getElementById('toast-stack'),
};

const state = {
  settings: null,
  treeData: null,
  previewsSummary: {
    byUrl: new Map(),
    capturedCount: 0,
    brokenCount: 0,
    totalBytes: 0,
  },
  viewType: 'folder', // 'folder' | 'all' | 'uncaptured' | 'broken'
  activeFolderId: '1',
  page: 1,
  searchQuery: '',
  expandedIds: new Set(['1', '2']),
  capturingUrls: new Set(),
  recentlyCapturedUrls: new Set(),
  ogTriedUrls: new Set(),
  editingSeparatorId: null,
  batchAbortController: null,
  activeBatchKind: null, // 'batch' | 'scan' | 'verify' | null
  lastPagedResult: null,
};

const colorSchemeMedia = window.matchMedia('(prefers-color-scheme: dark)');

function resolveEffectiveTheme(themeSetting) {
  if (themeSetting === 'light' || themeSetting === 'dark') return themeSetting;
  return colorSchemeMedia.matches ? 'dark' : 'light';
}

function applyTheme(themeSetting) {
  const root = document.documentElement;
  if (themeSetting === 'auto') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', themeSetting);
  }

  const effective = resolveEffectiveTheme(themeSetting);
  const iconName =
    themeSetting === 'auto'
      ? effective === 'dark'
        ? 'moon'
        : 'sun'
      : themeSetting === 'dark'
        ? 'moon'
        : 'sun';

  dom.iconTheme.replaceChildren(createIcon(iconName, 14));
  dom.labelTheme.textContent =
    themeSetting === 'auto'
      ? t('themeAuto')
      : themeSetting === 'light'
        ? t('themeLight')
        : t('themeDark');
}

function applyCardSize(cardSize) {
  const valid = ['compact', 'medium', 'large'].includes(cardSize) ? cardSize : 'medium';
  document.documentElement.dataset.cardSize = valid;
  return valid;
}

function applyLanguage(lang) {
  const activeLang = setLanguage(lang);
  document.documentElement.lang = activeLang;

  dom.mobileMenuBtn.setAttribute('aria-label', t('openFoldersMenu'));
  dom.labelSearchSr.textContent = t('searchSrLabel');
  dom.searchClearBtn.setAttribute('aria-label', t('clearSearchLabel'));
  dom.labelNewFolder.textContent = t('newFolder');
  dom.labelNewBookmark.textContent = t('newBookmark');
  dom.btnThemeToggle.title = t('themeToggleTooltip');
  dom.btnSettings.title = t('settingsTitle');
  dom.btnSettings.setAttribute('aria-label', t('settingsTitle'));
  dom.labelSyncPill.textContent = t('syncedWithChrome');

  dom.btnSize10.textContent = t('perPage', { size: 10 });
  dom.btnSize25.textContent = t('perPage', { size: 25 });
  dom.btnSize50.textContent = t('perPage', { size: 50 });

  dom.btnViewGrid.replaceChildren(createIcon('grid', 13), el('span', {}, [t('viewGrid')]));
  dom.btnViewList.replaceChildren(createIcon('list', 13), el('span', {}, [t('viewList')]));

  dom.btnCardCompact.textContent = t('cardSizeCompactShort');
  dom.btnCardCompact.title = t('cardSizeCompactTitle');
  dom.btnCardMedium.textContent = t('cardSizeMediumShort');
  dom.btnCardMedium.title = t('cardSizeMediumTitle');
  dom.btnCardLarge.textContent = t('cardSizeLargeShort');
  dom.btnCardLarge.title = t('cardSizeLargeTitle');

  dom.btnAddSeparator.replaceChildren(createIcon('plus', 13), el('span', {}, [t('addSeparator')]));
  dom.btnCancelCapture.textContent = t('cancelCapture');

  if (state.settings) {
    applyTheme(state.settings.theme);
  }
}

function initStaticIcons() {
  dom.mobileMenuBtn.replaceChildren(createIcon('menu', 18));
  dom.brandMark.replaceChildren(createIcon('brand-grid', 15, { strokeWidth: 2.2 }));
  dom.searchIconSlot.replaceChildren(createIcon('search', 15));
  dom.searchClearBtn.replaceChildren(createIcon('x', 13));
  dom.iconNewFolder.replaceChildren(createIcon('folder-plus', 14));
  dom.iconNewBookmark.replaceChildren(createIcon('plus', 14, { strokeWidth: 2.2 }));
  dom.btnSettings.replaceChildren(createIcon('settings', 15));
  dom.captureBannerSpinner.replaceChildren(createIcon('loader', 15, { className: 'spin' }));
}

function setMobileDrawerOpen(open) {
  dom.sidebar.classList.toggle('is-open', open);
  dom.sidebarBackdrop.classList.toggle('is-open', open);
  dom.mobileMenuBtn.setAttribute('aria-expanded', String(open));
}

function getActiveEntries() {
  const { treeData, previewsSummary, viewType, activeFolderId, searchQuery } = state;
  if (!treeData) return { entries: [], canReorder: false, title: '', ancestors: [] };

  if (searchQuery.trim()) {
    const matches = filterBookmarksByQuery(treeData.allBookmarks, searchQuery);
    return {
      entries: matches,
      canReorder: false,
      title: t('searchHeading', { query: searchQuery.trim() }),
      ancestors: [{ id: null, title: t('globalSearch') }],
    };
  }

  if (viewType === 'all') {
    return {
      entries: treeData.allBookmarks,
      canReorder: false,
      title: t('allBookmarks'),
      ancestors: [],
    };
  }

  if (viewType === 'uncaptured') {
    const list = treeData.allBookmarks.filter((bm) => {
      if (!isCapturableUrl(bm.url)) return false;
      const meta = previewsSummary.byUrl.get(bm.url);
      return !meta || meta.status !== 'captured';
    });
    return {
      entries: list,
      canReorder: false,
      title: t('withoutPreview'),
      ancestors: [],
    };
  }

  if (viewType === 'broken') {
    const list = treeData.allBookmarks.filter((bm) => {
      const meta = previewsSummary.byUrl.get(bm.url);
      return meta?.status === 'broken';
    });
    return {
      entries: list,
      canReorder: false,
      title: t('brokenLinks'),
      ancestors: [],
    };
  }

  const folder = treeData.foldersById.get(activeFolderId) || treeData.foldersById.get('1');
  if (!folder) {
    return { entries: [], canReorder: false, title: t('favoritesFallback'), ancestors: [] };
  }

  return {
    entries: folder.entries,
    canReorder: true,
    title: folder.title,
    ancestors: folder.ancestors,
  };
}

function computeSidebarCounts() {
  const { treeData, previewsSummary } = state;
  if (!treeData) {
    return { total: 0, uncaptured: 0, broken: 0, captured: 0, totalCapturable: 0, totalBytes: 0 };
  }

  const seenUrls = new Set();
  let totalCapturable = 0;
  let capturedUnique = 0;
  let uncaptured = 0;
  let broken = 0;

  for (const bm of treeData.allBookmarks) {
    const meta = previewsSummary.byUrl.get(bm.url);
    if (meta?.status === 'broken') broken += 1;

    if (isCapturableUrl(bm.url)) {
      if (!meta || meta.status !== 'captured') {
        uncaptured += 1;
      }
      if (!seenUrls.has(bm.url)) {
        seenUrls.add(bm.url);
        totalCapturable += 1;
        if (meta?.status === 'captured') capturedUnique += 1;
      }
    }
  }

  return {
    total: treeData.allBookmarks.length,
    uncaptured,
    broken,
    captured: capturedUnique,
    totalCapturable,
    totalBytes: previewsSummary.totalBytes,
  };
}

function renderBreadcrumb(ancestors, fallbackTitle) {
  dom.breadcrumb.replaceChildren();
  if (!ancestors || ancestors.length === 0) {
    dom.breadcrumb.appendChild(el('span', { className: 'breadcrumb-current' }, [fallbackTitle]));
    return;
  }

  ancestors.forEach((crumb, idx) => {
    const isLast = idx === ancestors.length - 1;
    if (idx > 0) {
      dom.breadcrumb.appendChild(createIcon('chevron-right', 12));
    }
    if (isLast || !crumb.id) {
      dom.breadcrumb.appendChild(el('span', { className: 'breadcrumb-current' }, [crumb.title]));
    } else {
      dom.breadcrumb.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: 'breadcrumb-btn',
            onClick: () => selectView('folder', crumb.id),
          },
          [crumb.title]
        )
      );
    }
  });
}

function renderPagination(paged) {
  dom.paginationBar.replaceChildren();

  const infoChildren = [];
  if (paged.totalBookmarks > 0) {
    const unitLabel =
      paged.totalBookmarks === 1 ? t('bookmarkSingular') : t('bookmarkPlural');
    infoChildren.push(
      el('span', {}, [
        t('showingPrefix'),
        el('strong', { className: 'tnum' }, [`${paged.startIndex}–${paged.endIndex}`]),
        t('showingOf'),
        el('strong', { className: 'tnum' }, [String(paged.totalBookmarks)]),
        ` ${unitLabel}`,
      ])
    );
  } else {
    infoChildren.push(el('span', {}, [t('zeroBookmarksView')]));
  }
  infoChildren.push(el('span', { className: 'drag-tip' }, [t('dragTip')]));

  const controls = el('nav', {
    className: 'pagination-controls tnum',
    'aria-label': t('paginationAria'),
  });

  controls.appendChild(
    el(
      'button',
      {
        type: 'button',
        className: 'page-btn',
        disabled: paged.page <= 1,
        onClick: () => goToPage(paged.page - 1),
      },
      [createIcon('chevron-left', 13), t('prevPage')]
    )
  );

  // Exibe janela compacta de páginas quando houver muitas páginas
  const pagesToShow = [];
  for (let p = 1; p <= paged.totalPages; p += 1) {
    if (p === 1 || p === paged.totalPages || Math.abs(p - paged.page) <= 2) {
      pagesToShow.push(p);
    } else if (pagesToShow[pagesToShow.length - 1] !== '...') {
      pagesToShow.push('...');
    }
  }

  for (const p of pagesToShow) {
    if (p === '...') {
      controls.appendChild(el('span', { className: 'nav-count' }, ['…']));
    } else {
      controls.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: `page-btn ${p === paged.page ? 'active' : ''}`,
            'aria-current': p === paged.page ? 'page' : null,
            onClick: () => goToPage(p),
          },
          [String(p)]
        )
      );
    }
  }

  controls.appendChild(
    el(
      'button',
      {
        type: 'button',
        className: 'page-btn',
        disabled: paged.page >= paged.totalPages,
        onClick: () => goToPage(paged.page + 1),
      },
      [t('nextPage'), createIcon('chevron-right', 13)]
    )
  );

  dom.paginationBar.append(el('div', { className: 'pagination-info' }, infoChildren), controls);
}

function renderAll() {
  if (!state.treeData || !state.settings) return;

  const counts = computeSidebarCounts();
  dom.searchInput.placeholder = t('searchPlaceholder', { count: counts.total });
  dom.searchClearBtn.hidden = state.searchQuery.length === 0;

  renderSidebar(dom.sidebar, {
    viewType: state.viewType,
    activeFolderId: state.activeFolderId,
    treeData: state.treeData,
    expandedIds: state.expandedIds,
    counts,
    isScanning: state.activeBatchKind === 'scan',
    isBusy: Boolean(state.batchAbortController),
    onSelectView: (type, folderId) => {
      setMobileDrawerOpen(false);
      selectView(type, folderId);
    },
    onToggleExpand: (folderId) => {
      if (state.expandedIds.has(folderId)) {
        state.expandedIds.delete(folderId);
      } else {
        state.expandedIds.add(folderId);
      }
      renderAll();
    },
    onCreateFolder: (parentId) => handleCreateFolder(parentId),
    onRenameFolder: (folder) => handleRenameFolder(folder),
    onDeleteFolder: (folder) => handleDeleteFolder(folder),
    onDropBookmarkToFolder: (bmId, folderId) => handleMoveBookmarkToFolder(bmId, folderId),
    onScanMissing: () => handleScanAllMissingPreviews(),
    onStopScan: () => state.batchAbortController?.abort(),
  });

  const active = getActiveEntries();
  const paged = paginateFolderEntries(active.entries, state.page, state.settings.pageSize);
  state.page = paged.page;
  state.lastPagedResult = paged;

  renderBreadcrumb(active.ancestors, active.title);
  dom.workspaceTitle.textContent = active.title;
  const countUnit = paged.totalBookmarks === 1 ? t('bookmarkSingular') : t('bookmarkPlural');
  dom.workspaceCount.textContent = `${paged.totalBookmarks} ${countUnit}`;

  dom.btnSize10.classList.toggle('active', state.settings.pageSize === 10);
  dom.btnSize25.classList.toggle('active', state.settings.pageSize === 25);
  dom.btnSize50.classList.toggle('active', state.settings.pageSize === 50);
  dom.btnViewGrid.classList.toggle('active', state.settings.viewMode === 'grid');
  dom.btnViewList.classList.toggle('active', state.settings.viewMode === 'list');
  dom.cardSizeGroup.hidden = state.settings.viewMode !== 'grid';
  dom.btnCardCompact.classList.toggle('active', state.settings.cardSize === 'compact');
  dom.btnCardMedium.classList.toggle('active', state.settings.cardSize === 'medium');
  dom.btnCardLarge.classList.toggle('active', state.settings.cardSize === 'large');

  dom.btnAddSeparator.disabled = !active.canReorder;

  const capturableInPage = paged.items.filter(
    (entry) => entry.kind === 'bookmark' && isCapturableUrl(entry.url)
  );
  dom.btnCapturePage.disabled = capturableInPage.length === 0 || Boolean(state.batchAbortController);
  dom.btnCapturePage.replaceChildren(
    createIcon('camera', 14),
    el('span', {}, [t('capturePage', { count: capturableInPage.length })])
  );

  renderBookmarkContent(dom.contentArea, {
    items: paged.items,
    viewMode: state.settings.viewMode,
    canReorder: active.canReorder,
    viewType: state.viewType,
    searchQuery: state.searchQuery.trim(),
    previewsByUrl: state.previewsSummary.byUrl,
    capturingUrlSet: state.capturingUrls,
    recentlyCapturedUrls: state.recentlyCapturedUrls,
    editingSeparatorId: state.editingSeparatorId,
    onOpenBookmark: (bm) => chrome.tabs.create({ url: bm.url }),
    onCaptureOne: (bm) => handleCaptureSingle(bm),
    onEditBookmark: (bm) => handleEditBookmark(bm),
    onDeleteBookmark: (bm) => handleDeleteBookmark(bm),
    onStartRenameSeparator: (sepId) => {
      state.editingSeparatorId = sepId;
      renderAll();
    },
    onSaveRenameSeparator: (sep, newLabel) => handleSaveRenameSeparator(sep, newLabel),
    onDeleteSeparator: (sep) => handleDeleteSeparator(sep),
    onReorderEntry: (draggedId, targetId, position) => handleReorderEntry(draggedId, targetId, position),
    onNewBookmark: () => handleCreateBookmark(),
    onNewFolder: () => handleCreateFolder(state.activeFolderId),
    onClearSearch: () => {
      state.searchQuery = '';
      dom.searchInput.value = '';
      state.page = 1;
      renderAll();
    },
    onSelectView: (vt) => selectView(vt),
    onVerifyLinks: () => handleVerifyLinks(),
  });

  renderPagination(paged);

  // Camada 1: busca leve de og:image em segundo plano para itens visíveis ainda sem preview
  if (state.settings.autoFetchOg) {
    warmOgPreviewsForVisible(capturableInPage);
  }
}

async function warmOgPreviewsForVisible(bookmarks) {
  const candidates = bookmarks.filter((bm) => {
    if (state.ogTriedUrls.has(bm.url)) return false;
    const meta = state.previewsSummary.byUrl.get(bm.url);
    return !meta;
  });
  if (candidates.length === 0) return;

  for (const bm of candidates) {
    state.ogTriedUrls.add(bm.url);
  }

  let updated = false;
  const concurrency = 2;
  let idx = 0;

  async function worker() {
    while (idx < candidates.length) {
      const bm = candidates[idx];
      idx += 1;
      const res = await tryFetchOgPreview(bm.url);
      if (res.ok || res.status === 'broken') {
        updated = true;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, candidates.length) }, () => worker()));
  if (updated) {
    await refreshPreviewsOnly();
  }
}

async function refreshPreviewsOnly() {
  state.previewsSummary = await getAllPreviewsSummary();
  renderAll();
}

async function refreshAllData() {
  const [treeData, previewsSummary] = await Promise.all([getTreeData(), getAllPreviewsSummary()]);
  state.treeData = treeData;
  state.previewsSummary = previewsSummary;

  if (!treeData.foldersById.has(state.activeFolderId)) {
    state.activeFolderId = treeData.rootChildren[0] || '1';
  }
  renderAll();
}

function selectView(type, folderId) {
  state.viewType = type;
  if (folderId) {
    state.activeFolderId = folderId;
    saveSettings({ lastFolderId: folderId }).then((next) => {
      state.settings = next;
    });
  }
  state.page = 1;
  state.searchQuery = '';
  dom.searchInput.value = '';
  renderAll();
}

function goToPage(page) {
  state.page = page;
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function handleCreateBookmark() {
  openBookmarkModal({
    mode: 'create',
    folders: state.treeData.orderedFolders,
    defaultFolderId: state.activeFolderId,
    onSubmit: async ({ title, url, parentId }) => {
      await createBookmark({ parentId, title, url });
      showToast(dom.toastStack, { message: t('toastBookmarkCreated'), type: 'success' });
      await refreshAllData();
    },
  });
}

function handleEditBookmark(bm) {
  openBookmarkModal({
    mode: 'edit',
    bookmark: bm,
    folders: state.treeData.orderedFolders,
    defaultFolderId: bm.parentId,
    onSubmit: async ({ title, url, parentId }) => {
      await updateBookmark(bm.id, { title, url });
      if (parentId !== bm.parentId) {
        await moveBookmark(bm.id, { parentId });
      }
      showToast(dom.toastStack, { message: t('toastBookmarkUpdated'), type: 'success' });
      await refreshAllData();
    },
  });
}

function handleDeleteBookmark(bm) {
  openConfirmDeleteModal({
    title: t('deleteBookmarkTitle'),
    message: t('deleteBookmarkConfirm', { title: bm.title }),
    onConfirm: async () => {
      await removeBookmark(bm.id);
      showToast(dom.toastStack, { message: t('toastBookmarkRemoved'), type: 'info' });
      await refreshAllData();
    },
  });
}

function handleCreateFolder(parentId) {
  openFolderModal({
    mode: 'create',
    folders: state.treeData.orderedFolders,
    defaultParentId: parentId || state.activeFolderId || '1',
    onSubmit: async ({ title, parentId: chosenParent }) => {
      const created = await createFolder({ parentId: chosenParent, title });
      state.expandedIds.add(chosenParent);
      state.activeFolderId = created.id;
      state.viewType = 'folder';
      state.page = 1;
      showToast(dom.toastStack, { message: t('toastFolderCreated', { title }), type: 'success' });
      await refreshAllData();
    },
  });
}

function handleRenameFolder(folder) {
  openFolderModal({
    mode: 'edit',
    folder,
    folders: state.treeData.orderedFolders,
    onSubmit: async ({ title }) => {
      await renameFolder(folder.id, title);
      showToast(dom.toastStack, { message: t('toastFolderRenamed'), type: 'success' });
      await refreshAllData();
    },
  });
}

function handleDeleteFolder(folder) {
  openConfirmDeleteModal({
    title: t('deleteFolderTitle'),
    message: t('deleteFolderConfirm', {
      title: folder.title,
      count: folder.totalBookmarkCount,
    }),
    confirmLabel: t('deleteFolderBtn'),
    onConfirm: async () => {
      await removeFolderTree(folder.id);
      if (state.activeFolderId === folder.id) {
        state.activeFolderId = folder.parentId && folder.parentId !== '0' ? folder.parentId : '1';
      }
      showToast(dom.toastStack, { message: t('toastFolderRemoved'), type: 'info' });
      await refreshAllData();
    },
  });
}

async function handleSaveRenameSeparator(sep, rawLabel) {
  state.editingSeparatorId = null;
  const trimmed = rawLabel.trim();
  if (!trimmed) {
    showToast(dom.toastStack, { message: t('toastSepEmpty'), type: 'error' });
    renderAll();
    return;
  }
  await renameSeparator(sep.id, trimmed);
  showToast(dom.toastStack, { message: t('toastSepUpdated'), type: 'success' });
  await refreshAllData();
}

function handleDeleteSeparator(sep) {
  openConfirmDeleteModal({
    title: t('deleteSeparatorTitle'),
    message: t('deleteSeparatorConfirm', { label: sep.label }),
    confirmLabel: t('removeBtn'),
    onConfirm: async () => {
      await removeBookmark(sep.id);
      showToast(dom.toastStack, { message: t('toastSepRemoved'), type: 'info' });
      await refreshAllData();
    },
  });
}

async function handleMoveBookmarkToFolder(bookmarkId, targetFolderId) {
  try {
    await moveBookmark(bookmarkId, { parentId: targetFolderId });
    const folder = state.treeData.foldersById.get(targetFolderId);
    showToast(dom.toastStack, {
      message: t('toastMovedToFolder', { folder: folder?.title || t('favoritesFallback') }),
      type: 'success',
    });
    await refreshAllData();
  } catch (err) {
    showToast(dom.toastStack, { message: err?.message || t('toastMoveFailed'), type: 'error' });
  }
}

async function handleReorderEntry(draggedId, targetId, position) {
  const folder = state.treeData.foldersById.get(state.activeFolderId);
  if (!folder) return;

  const dragged = folder.entries.find((e) => e.id === draggedId);
  const target = folder.entries.find((e) => e.id === targetId);
  if (!dragged || !target) return;

  let targetIndex = target.index;
  if (position === 'after') {
    targetIndex += 1;
  }
  if (dragged.index < targetIndex) {
    targetIndex -= 1;
  }

  try {
    await moveBookmark(dragged.id, { parentId: folder.id, index: Math.max(0, targetIndex) });
    await refreshAllData();
  } catch (err) {
    showToast(dom.toastStack, { message: err?.message || t('toastReorderFailed'), type: 'error' });
  }
}

async function handleCaptureSingle(bm) {
  if (state.capturingUrls.has(bm.url)) return;
  state.capturingUrls.add(bm.url);
  renderAll();

  try {
    const res = await captureSingleScreenshot(bm.url, {
      useRemoteScreenshot: state.settings.useRemoteScreenshot,
    });
    state.capturingUrls.delete(bm.url);
    if (res.ok) {
      state.recentlyCapturedUrls.add(bm.url);
      setTimeout(() => {
        state.recentlyCapturedUrls.delete(bm.url);
        renderAll();
      }, 1500);
      showToast(dom.toastStack, {
        message: t('toastPreviewCaptured', { title: bm.title }),
        type: 'success',
      });
    } else {
      showToast(dom.toastStack, { message: res.error || t('toastCaptureFailed'), type: 'error' });
    }
  } finally {
    state.capturingUrls.delete(bm.url);
    await refreshPreviewsOnly();
  }
}

async function handleCaptureCurrentPage() {
  if (state.batchAbortController || !state.lastPagedResult) return;
  const targets = state.lastPagedResult.items.filter(
    (entry) => entry.kind === 'bookmark' && isCapturableUrl(entry.url)
  );
  if (targets.length === 0) return;

  const controller = new AbortController();
  state.batchAbortController = controller;
  state.activeBatchKind = 'batch';
  dom.captureBanner.hidden = false;
  dom.captureBannerFill.style.width = '0%';
  dom.captureBannerText.textContent = t('capturingProgress', {
    done: 0,
    total: targets.length,
    title: targets[0].title,
  });
  renderAll();

  try {
    const result = await captureBatchScreenshots(targets, {
      useRemoteScreenshot: state.settings.useRemoteScreenshot,
      signal: controller.signal,
      onItemStart: (item, index, total) => {
        state.capturingUrls.add(item.url);
        dom.captureBannerText.textContent = t('capturingProgress', {
          done: index,
          total,
          title: item.title,
        });
        renderAll();
      },
      onItemDone: async (item, res, index, total) => {
        state.capturingUrls.delete(item.url);
        if (res.ok) {
          state.recentlyCapturedUrls.add(item.url);
          setTimeout(() => state.recentlyCapturedUrls.delete(item.url), 1500);
        }
        const pct = Math.round(((index + 1) / total) * 100);
        dom.captureBannerFill.style.width = `${pct}%`;
        state.previewsSummary = await getAllPreviewsSummary();
        renderAll();
      },
    });

    if (result.cancelled) {
      showToast(dom.toastStack, {
        message: t('toastCaptureCancelled', { count: result.captured }),
        type: 'info',
      });
    } else {
      showToast(dom.toastStack, {
        message: result.failed
          ? t('toastCaptureDoneWithFail', { captured: result.captured, failed: result.failed })
          : t('toastCaptureDone', { captured: result.captured }),
        type: result.failed && result.captured === 0 ? 'error' : 'success',
      });
    }
  } catch (err) {
    showToast(dom.toastStack, {
      message: err?.message || t('toastBatchError'),
      type: 'error',
    });
  } finally {
    state.batchAbortController = null;
    state.activeBatchKind = null;
    state.capturingUrls.clear();
    dom.captureBanner.hidden = true;
    await refreshPreviewsOnly();
  }
}

async function handleScanAllMissingPreviews() {
  if (state.batchAbortController || !state.treeData) return;
  const targets = state.treeData.allBookmarks.filter((bm) => {
    if (!isCapturableUrl(bm.url)) return false;
    const meta = state.previewsSummary.byUrl.get(bm.url);
    return !meta || meta.status !== 'captured';
  });

  if (targets.length === 0) {
    showToast(dom.toastStack, { message: t('toastAllPreviewsReady'), type: 'info' });
    return;
  }

  const controller = new AbortController();
  state.batchAbortController = controller;
  state.activeBatchKind = 'scan';
  dom.captureBanner.hidden = false;
  dom.captureBannerFill.style.width = '0%';
  dom.captureBannerText.textContent = t('scanningProgress', {
    done: 0,
    total: targets.length,
    title: targets[0].title,
  });
  renderAll();

  try {
    const result = await scanMissingPreviewsSequentially(targets, {
      useRemoteScreenshot: state.settings.useRemoteScreenshot,
      delayBetweenMs: 350,
      signal: controller.signal,
      onItemStart: (item, index, total) => {
        state.capturingUrls.add(item.url);
        dom.captureBannerText.textContent = t('scanningProgress', {
          done: index + 1,
          total,
          title: item.title,
        });
        renderAll();
      },
      onItemDone: async (item, res, index, total) => {
        state.capturingUrls.delete(item.url);
        if (res.ok) {
          state.recentlyCapturedUrls.add(item.url);
          setTimeout(() => state.recentlyCapturedUrls.delete(item.url), 1500);
        }
        const pct = Math.round(((index + 1) / total) * 100);
        dom.captureBannerFill.style.width = `${pct}%`;
        state.previewsSummary = await getAllPreviewsSummary();
        renderAll();
      },
    });

    if (result.cancelled) {
      showToast(dom.toastStack, {
        message: t('toastScanCancelled', { captured: result.captured }),
        type: 'info',
      });
    } else {
      showToast(dom.toastStack, {
        message: result.failed
          ? t('toastScanDoneWithFail', { captured: result.captured, failed: result.failed })
          : t('toastScanDone', { captured: result.captured }),
        type: result.failed && result.captured === 0 ? 'error' : 'success',
      });
    }
  } catch (err) {
    showToast(dom.toastStack, {
      message: err?.message || t('toastBatchError'),
      type: 'error',
    });
  } finally {
    state.batchAbortController = null;
    state.activeBatchKind = null;
    state.capturingUrls.clear();
    dom.captureBanner.hidden = true;
    await refreshPreviewsOnly();
  }
}

async function handleVerifyLinks() {
  if (state.batchAbortController) return;
  const targets = state.treeData?.allBookmarks || [];
  if (targets.length === 0) return;

  const controller = new AbortController();
  state.batchAbortController = controller;
  state.activeBatchKind = 'verify';
  dom.captureBanner.hidden = false;
  dom.captureBannerFill.style.width = '0%';
  dom.captureBannerText.textContent = t('verifyingProgress', { done: 0, total: targets.length });
  renderAll();

  try {
    const res = await verifyLinksHealth(targets, {
      signal: controller.signal,
      onProgress: (done, total) => {
        dom.captureBannerText.textContent = t('verifyingProgress', { done, total });
        dom.captureBannerFill.style.width = `${Math.round((done / total) * 100)}%`;
      },
    });
    showToast(dom.toastStack, {
      message: t('toastVerifyDone', { broken: res.broken }),
      type: res.broken > 0 ? 'info' : 'success',
    });
  } finally {
    state.batchAbortController = null;
    state.activeBatchKind = null;
    dom.captureBanner.hidden = true;
    await refreshPreviewsOnly();
  }
}

function wireEvents() {
  dom.mobileMenuBtn.addEventListener('click', () => {
    const open = !dom.sidebar.classList.contains('is-open');
    setMobileDrawerOpen(open);
  });

  dom.sidebarBackdrop.addEventListener('click', () => setMobileDrawerOpen(false));

  let searchTimer = null;
  dom.searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.searchQuery = dom.searchInput.value;
      state.page = 1;
      renderAll();
    }, 120);
  });

  dom.searchClearBtn.addEventListener('click', () => {
    state.searchQuery = '';
    dom.searchInput.value = '';
    state.page = 1;
    renderAll();
    dom.searchInput.focus();
  });

  dom.btnNewFolder.addEventListener('click', () => handleCreateFolder(state.activeFolderId));
  dom.btnNewBookmark.addEventListener('click', () => handleCreateBookmark());

  dom.btnThemeToggle.addEventListener('click', async () => {
    const order = ['auto', 'light', 'dark'];
    const next = order[(order.indexOf(state.settings.theme) + 1) % order.length];
    state.settings = await saveSettings({ theme: next });
    applyTheme(next);
  });

  colorSchemeMedia.addEventListener('change', () => {
    if (state.settings?.theme === 'auto') {
      applyTheme('auto');
    }
  });

  dom.btnSettings.addEventListener('click', () => {
    const counts = computeSidebarCounts();
    openSettingsModal({
      settings: state.settings,
      uncapturedCount: counts.uncaptured,
      isBusy: Boolean(state.batchAbortController),
      onSaveSettings: async (patch) => {
        state.settings = await saveSettings(patch);
        applyLanguage(state.settings.language);
        applyTheme(state.settings.theme);
        applyCardSize(state.settings.cardSize);
        state.page = 1;
        showToast(dom.toastStack, { message: t('toastPrefsSaved'), type: 'success' });
        renderAll();
      },
      onClearCache: async () => {
        await clearAllPreviews();
        state.ogTriedUrls.clear();
        showToast(dom.toastStack, { message: t('toastCacheCleared'), type: 'info' });
        await refreshPreviewsOnly();
      },
      onVerifyLinks: () => handleVerifyLinks(),
      onScanMissing: () => handleScanAllMissingPreviews(),
    });
  });

  for (const btn of [dom.btnSize10, dom.btnSize25, dom.btnSize50]) {
    btn.addEventListener('click', async () => {
      const size = Number(btn.dataset.size);
      if (state.settings.pageSize === size) return;
      state.settings = await saveSettings({ pageSize: size });
      state.page = 1;
      renderAll();
    });
  }

  for (const btn of [dom.btnViewGrid, dom.btnViewList]) {
    btn.addEventListener('click', async () => {
      const mode = btn.dataset.view;
      if (state.settings.viewMode === mode) return;
      state.settings = await saveSettings({ viewMode: mode });
      renderAll();
    });
  }

  for (const btn of [dom.btnCardCompact, dom.btnCardMedium, dom.btnCardLarge]) {
    btn.addEventListener('click', async () => {
      const cardSize = applyCardSize(btn.dataset.cardSize);
      if (state.settings.cardSize === cardSize) return;
      state.settings = await saveSettings({ cardSize });
      renderAll();
    });
  }

  dom.btnAddSeparator.addEventListener('click', () => {
    if (state.viewType !== 'folder' || state.searchQuery.trim()) return;
    openSeparatorModal({
      onSubmit: async (label) => {
        const folder = state.treeData.foldersById.get(state.activeFolderId);
        let insertIndex;
        if (state.lastPagedResult?.items?.length) {
          const lastItem = state.lastPagedResult.items[state.lastPagedResult.items.length - 1];
          insertIndex = lastItem.index + 1;
        } else if (folder) {
          insertIndex = folder.entries.length;
        }
        await createSeparator({ parentId: state.activeFolderId, label, index: insertIndex });
        showToast(dom.toastStack, { message: t('toastSepCreated', { label }), type: 'success' });
        await refreshAllData();
      },
    });
  });

  dom.btnCapturePage.addEventListener('click', () => handleCaptureCurrentPage());
  dom.btnCancelCapture.addEventListener('click', () => {
    state.batchAbortController?.abort();
  });

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      dom.searchInput.focus();
      dom.searchInput.select();
    } else if (!isTyping && e.key === '/') {
      e.preventDefault();
      dom.searchInput.focus();
    } else if (e.key === 'Escape' && document.activeElement === dom.searchInput && state.searchQuery) {
      state.searchQuery = '';
      dom.searchInput.value = '';
      state.page = 1;
      renderAll();
    }
  });
}

async function init() {
  initStaticIcons();
  state.settings = await loadSettings();
  if (![10, 25, 50].includes(state.settings.pageSize)) {
    state.settings = await saveSettings({ pageSize: 10 });
  }
  state.activeFolderId = state.settings.lastFolderId || '1';
  applyLanguage(state.settings.language);
  applyTheme(state.settings.theme);
  applyCardSize(state.settings.cardSize);

  wireEvents();
  await refreshAllData();
  subscribeBookmarkChanges(() => refreshAllData());

  chrome.runtime?.onMessage?.addListener((msg) => {
    if (msg?.type === 'PREVIEW_UPDATED') {
      refreshPreviewsOnly();
    }
  });
}

init();
