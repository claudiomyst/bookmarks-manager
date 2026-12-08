import { buildSeparatorUrl, formatSeparatorTitle, isSeparatorNode, parseSeparatorLabel } from '../utils/format.js';

/**
 * Lê e indexa toda a árvore nativa de favoritos do Chrome.
 * @returns {Promise<{
 *   rootChildren: any[],
 *   foldersById: Map<string, any>,
 *   orderedFolders: any[],
 *   allBookmarks: any[]
 * }>}
 */
export async function getTreeData() {
  const tree = await chrome.bookmarks.getTree();
  const root = tree[0] ?? { id: '0', children: [] };

  const foldersById = new Map();
  const orderedFolders = [];
  const allBookmarks = [];

  function walkFolder(node, depth, ancestors) {
    const isRootContainer = node.id === '0';
    const children = Array.isArray(node.children) ? node.children : [];
    const currentAncestors = isRootContainer
      ? []
      : [...ancestors, { id: node.id, title: node.title || 'Pasta' }];

    const pathLabel = currentAncestors.map((a) => a.title).join(' › ');
    const entries = [];
    const childFolderIds = [];
    let directBookmarkCount = 0;

    for (const child of children) {
      if (child.url !== undefined) {
        if (isSeparatorNode(child)) {
          entries.push({
            kind: 'separator',
            id: child.id,
            parentId: child.parentId,
            index: child.index,
            title: child.title,
            label: parseSeparatorLabel(child.title),
            url: child.url,
            dateAdded: child.dateAdded || 0,
          });
        } else {
          const bm = {
            kind: 'bookmark',
            id: child.id,
            parentId: child.parentId,
            index: child.index,
            title: child.title || child.url,
            url: child.url,
            dateAdded: child.dateAdded || 0,
            folderPath: pathLabel,
          };
          entries.push(bm);
          allBookmarks.push(bm);
          directBookmarkCount += 1;
        }
      } else {
        childFolderIds.push(child.id);
      }
    }

    let folderRecord = null;
    if (!isRootContainer) {
      folderRecord = {
        id: node.id,
        parentId: node.parentId,
        title: node.title || 'Sem nome',
        depth,
        ancestors: currentAncestors,
        pathLabel,
        entries,
        childFolderIds,
        directBookmarkCount,
        totalBookmarkCount: directBookmarkCount,
        isSystemFolder: node.id === '1' || node.id === '2' || node.id === '3',
      };
      foldersById.set(node.id, folderRecord);
      orderedFolders.push(folderRecord);
    }

    let recursiveSubCount = 0;
    for (const child of children) {
      if (child.url === undefined) {
        recursiveSubCount += walkFolder(child, isRootContainer ? 0 : depth + 1, currentAncestors);
      }
    }

    if (folderRecord) {
      folderRecord.totalBookmarkCount = directBookmarkCount + recursiveSubCount;
    }

    return directBookmarkCount + recursiveSubCount;
  }

  walkFolder(root, 0, []);

  return {
    rootChildren: (root.children ?? []).map((c) => c.id),
    foldersById,
    orderedFolders,
    allBookmarks,
  };
}

export async function createBookmark({ parentId, title, url, index }) {
  return chrome.bookmarks.create({ parentId, title, url, index });
}

export async function updateBookmark(id, { title, url }) {
  return chrome.bookmarks.update(id, { title, url });
}

export async function moveBookmark(id, { parentId, index }) {
  const dest = index !== undefined ? { parentId, index } : { parentId };
  return chrome.bookmarks.move(id, dest);
}

export async function removeBookmark(id) {
  return chrome.bookmarks.remove(id);
}

export async function createFolder({ parentId, title }) {
  return chrome.bookmarks.create({ parentId, title });
}

export async function renameFolder(id, title) {
  return chrome.bookmarks.update(id, { title });
}

export async function removeFolderTree(id) {
  return chrome.bookmarks.removeTree(id);
}

export async function createSeparator({ parentId, label, index }) {
  return chrome.bookmarks.create({
    parentId,
    title: formatSeparatorTitle(label),
    url: buildSeparatorUrl(),
    index,
  });
}

export async function renameSeparator(id, label) {
  return chrome.bookmarks.update(id, { title: formatSeparatorTitle(label) });
}

/**
 * Inscreve listener com debounce para alterações feitas fora ou dentro da extensão.
 * @param {() => void} onChange
 * @returns {() => void}
 */
export function subscribeBookmarkChanges(onChange) {
  if (typeof chrome === 'undefined' || !chrome.bookmarks) {
    return () => {};
  }
  let timer = null;
  const trigger = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => onChange(), 150);
  };

  chrome.bookmarks.onCreated.addListener(trigger);
  chrome.bookmarks.onRemoved.addListener(trigger);
  chrome.bookmarks.onChanged.addListener(trigger);
  chrome.bookmarks.onMoved.addListener(trigger);
  chrome.bookmarks.onChildrenReordered?.addListener(trigger);

  return () => {
    if (timer) clearTimeout(timer);
    chrome.bookmarks.onCreated.removeListener(trigger);
    chrome.bookmarks.onRemoved.removeListener(trigger);
    chrome.bookmarks.onChanged.removeListener(trigger);
    chrome.bookmarks.onMoved.removeListener(trigger);
    chrome.bookmarks.onChildrenReordered?.removeListener(trigger);
  };
}
