import { createIcon, el } from '../utils/dom.js';
import { formatSeparatorTitle, validateBookmarkUrl } from '../utils/format.js';
import { t } from '../utils/i18n.js';

function createBaseDialog(titleText, onCloseCleanup) {
  const dialog = el('dialog', { className: 'bm-dialog' });
  const close = () => {
    dialog.close();
    dialog.remove();
    onCloseCleanup?.();
  };

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });

  const header = el('div', { className: 'dialog-header' }, [
    el('h2', { className: 'dialog-title' }, [titleText]),
    el(
      'button',
      {
        type: 'button',
        className: 'sep-action-btn',
        'aria-label': t('modalClose'),
        onClick: close,
      },
      [createIcon('x', 16)]
    ),
  ]);

  dialog.appendChild(header);
  return { dialog, close };
}

/**
 * Modal de criação ou edição de favorito (inclui seletor de pasta destino para acessibilidade).
 */
export function openBookmarkModal({ mode, bookmark, folders, defaultFolderId, onSubmit }) {
  const isEdit = mode === 'edit';
  const { dialog, close } = createBaseDialog(isEdit ? t('editBookmark') : t('newBookmark'));

  const titleInput = el('input', {
    id: 'bm-title-input',
    type: 'text',
    className: 'form-control',
    value: isEdit ? bookmark.title : '',
    placeholder: t('titlePlaceholder'),
    required: true,
  });
  const titleError = el('span', { className: 'field-error', hidden: true });

  const urlInput = el('input', {
    id: 'bm-url-input',
    type: 'text',
    className: 'form-control',
    value: isEdit ? bookmark.url : '',
    placeholder: t('urlPlaceholder'),
    required: true,
  });
  const urlError = el('span', { className: 'field-error', hidden: true });

  const folderSelect = el('select', { id: 'bm-folder-select', className: 'form-control' });
  const targetId = isEdit ? bookmark.parentId : defaultFolderId || '1';
  for (const f of folders) {
    const opt = el('option', { value: f.id, selected: f.id === targetId }, [f.pathLabel || f.title]);
    folderSelect.appendChild(opt);
  }

  const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, [
    isEdit ? t('saveChanges') : t('createBookmark'),
  ]);

  const form = el(
    'form',
    {
      noValidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        titleError.hidden = true;
        urlError.hidden = true;
        titleInput.classList.remove('is-invalid');
        urlInput.classList.remove('is-invalid');

        const title = titleInput.value.trim();
        let hasError = false;

        if (!title) {
          titleError.textContent = t('errTitleRequired');
          titleError.hidden = false;
          titleInput.classList.add('is-invalid');
          hasError = true;
        }

        const urlCheck = validateBookmarkUrl(urlInput.value);
        if (!urlCheck.valid) {
          urlError.textContent = urlCheck.errorKey ? t(urlCheck.errorKey) : urlCheck.error;
          urlError.hidden = false;
          urlInput.classList.add('is-invalid');
          hasError = true;
        }

        if (hasError) return;

        submitBtn.disabled = true;
        submitBtn.classList.add('is-loading');
        try {
          await onSubmit({
            title,
            url: urlCheck.normalizedUrl,
            parentId: folderSelect.value,
          });
          close();
        } catch (err) {
          urlError.textContent = err?.message || t('errSaveBookmark');
          urlError.hidden = false;
        } finally {
          submitBtn.disabled = false;
          submitBtn.classList.remove('is-loading');
        }
      },
    },
    [
      el('div', { className: 'dialog-body' }, [
        el('div', { className: 'form-field' }, [
          el('label', { className: 'form-label', for: 'bm-title-input' }, [t('titleLabel')]),
          titleInput,
          titleError,
        ]),
        el('div', { className: 'form-field' }, [
          el('label', { className: 'form-label', for: 'bm-url-input' }, [t('urlLabel')]),
          urlInput,
          urlError,
        ]),
        el('div', { className: 'form-field' }, [
          el('label', { className: 'form-label', for: 'bm-folder-select' }, [t('destFolderLabel')]),
          folderSelect,
        ]),
      ]),
      el('div', { className: 'dialog-footer' }, [
        el('button', { type: 'button', className: 'btn btn-secondary', onClick: close }, [t('cancel')]),
        submitBtn,
      ]),
    ]
  );

  dialog.appendChild(form);
  document.body.appendChild(dialog);
  dialog.showModal();
  titleInput.focus();
}

/**
 * Modal de criação ou renomeação de pasta.
 */
export function openFolderModal({ mode, folder, folders, defaultParentId, onSubmit }) {
  const isEdit = mode === 'edit';
  const { dialog, close } = createBaseDialog(
    isEdit ? t('modalRenameFolder') : t('modalNewFolder')
  );

  const nameInput = el('input', {
    id: 'bm-folder-name',
    type: 'text',
    className: 'form-control',
    value: isEdit ? folder.title : '',
    placeholder: t('folderNamePlaceholder'),
    required: true,
  });
  const nameError = el('span', { className: 'field-error', hidden: true });

  const parentSelect = el('select', { id: 'bm-parent-folder', className: 'form-control' });
  const chosenParent = defaultParentId || '1';
  for (const f of folders) {
    parentSelect.appendChild(
      el('option', { value: f.id, selected: f.id === chosenParent }, [f.pathLabel || f.title])
    );
  }

  const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, [
    isEdit ? t('renameBtn') : t('createFolderBtn'),
  ]);

  const bodyFields = [
    el('div', { className: 'form-field' }, [
      el('label', { className: 'form-label', for: 'bm-folder-name' }, [t('folderNameLabel')]),
      nameInput,
      nameError,
    ]),
  ];

  if (!isEdit) {
    bodyFields.push(
      el('div', { className: 'form-field' }, [
        el('label', { className: 'form-label', for: 'bm-parent-folder' }, [t('parentFolderLabel')]),
        parentSelect,
      ])
    );
  }

  const form = el(
    'form',
    {
      noValidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        nameError.hidden = true;
        nameInput.classList.remove('is-invalid');
        const title = nameInput.value.trim();
        if (!title) {
          nameError.textContent = t('errFolderNameRequired');
          nameError.hidden = false;
          nameInput.classList.add('is-invalid');
          return;
        }
        submitBtn.disabled = true;
        submitBtn.classList.add('is-loading');
        try {
          await onSubmit({ title, parentId: parentSelect.value });
          close();
        } catch (err) {
          nameError.textContent = err?.message || t('errSaveFolder');
          nameError.hidden = false;
        } finally {
          submitBtn.disabled = false;
          submitBtn.classList.remove('is-loading');
        }
      },
    },
    [
      el('div', { className: 'dialog-body' }, bodyFields),
      el('div', { className: 'dialog-footer' }, [
        el('button', { type: 'button', className: 'btn btn-secondary', onClick: close }, [t('cancel')]),
        submitBtn,
      ]),
    ]
  );

  dialog.appendChild(form);
  document.body.appendChild(dialog);
  dialog.showModal();
  nameInput.focus();
}

/**
 * Modal de criação de separador compatível com o Chrome (──── Seção ────).
 */
export function openSeparatorModal({ onSubmit }) {
  const { dialog, close } = createBaseDialog(t('modalNewSeparator'));

  const input = el('input', {
    id: 'bm-sep-name',
    type: 'text',
    className: 'form-control',
    placeholder: t('separatorPlaceholder'),
  });
  const defaultSepTitle = formatSeparatorTitle(t('separatorDefaultName'));
  const preview = el('span', { className: 'field-hint', style: 'font-family: var(--font-mono);' }, [
    t('separatorPreviewHint', { title: defaultSepTitle }),
  ]);
  input.addEventListener('input', () => {
    const title = formatSeparatorTitle(input.value || t('separatorDefaultName'));
    preview.textContent = t('separatorPreviewHint', { title });
  });

  const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, [
    t('createSeparatorBtn'),
  ]);

  const form = el(
    'form',
    {
      onSubmit: async (e) => {
        e.preventDefault();
        submitBtn.disabled = true;
        try {
          await onSubmit(input.value.trim() || t('separatorDefaultName'));
          close();
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    [
      el('div', { className: 'dialog-body' }, [
        el('div', { className: 'form-field' }, [
          el('label', { className: 'form-label', for: 'bm-sep-name' }, [t('separatorTitleLabel')]),
          input,
          preview,
        ]),
      ]),
      el('div', { className: 'dialog-footer' }, [
        el('button', { type: 'button', className: 'btn btn-secondary', onClick: close }, [t('cancel')]),
        submitBtn,
      ]),
    ]
  );

  dialog.appendChild(form);
  document.body.appendChild(dialog);
  dialog.showModal();
  input.focus();
}

/**
 * Modal genérico de confirmação de exclusão.
 */
export function openConfirmDeleteModal({ title, message, confirmLabel = t('deleteBtn'), onConfirm }) {
  const { dialog, close } = createBaseDialog(title);
  const confirmBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-danger',
      onClick: async () => {
        confirmBtn.disabled = true;
        confirmBtn.classList.add('is-loading');
        try {
          await onConfirm();
          close();
        } finally {
          confirmBtn.disabled = false;
          confirmBtn.classList.remove('is-loading');
        }
      },
    },
    [confirmLabel]
  );

  dialog.append(
    el('div', { className: 'dialog-body' }, [el('p', {}, [message])]),
    el('div', { className: 'dialog-footer' }, [
      el('button', { type: 'button', className: 'btn btn-secondary', onClick: close }, [t('cancel')]),
      confirmBtn,
    ])
  );

  document.body.appendChild(dialog);
  dialog.showModal();
  confirmBtn.focus();
}

/**
 * Modal de configurações da extensão (idioma, tema, paginação, tamanho do card, scanner, cache e saúde de links).
 */
export function openSettingsModal({
  settings,
  uncapturedCount = 0,
  isBusy = false,
  onSaveSettings,
  onClearCache,
  onVerifyLinks,
  onScanMissing,
}) {
  const { dialog, close } = createBaseDialog(t('settingsModalTitle'));

  const languageSelect = el('select', { id: 'cfg-language', className: 'form-control' }, [
    el('option', { value: 'pt-BR', selected: settings.language !== 'en-US' }, [
      'Português (Brasil)',
    ]),
    el('option', { value: 'en-US', selected: settings.language === 'en-US' }, ['English']),
  ]);

  const themeSelect = el('select', { id: 'cfg-theme', className: 'form-control' }, [
    el('option', { value: 'auto', selected: settings.theme === 'auto' }, [t('themeAutoOption')]),
    el('option', { value: 'light', selected: settings.theme === 'light' }, [t('themeLightOption')]),
    el('option', { value: 'dark', selected: settings.theme === 'dark' }, [t('themeDarkOption')]),
  ]);

  const pageSizeSelect = el('select', { id: 'cfg-pagesize', className: 'form-control' }, [
    el('option', { value: '10', selected: settings.pageSize === 10 }, [
      t('pageSizeOption', { size: 10 }),
    ]),
    el('option', { value: '25', selected: settings.pageSize === 25 }, [
      t('pageSizeOption', { size: 25 }),
    ]),
    el('option', { value: '50', selected: settings.pageSize === 50 }, [
      t('pageSizeOption', { size: 50 }),
    ]),
  ]);

  const cardSizeSelect = el('select', { id: 'cfg-cardsize', className: 'form-control' }, [
    el('option', { value: 'compact', selected: settings.cardSize === 'compact' }, [
      t('cardSizeCompactOption'),
    ]),
    el('option', { value: 'medium', selected: !settings.cardSize || settings.cardSize === 'medium' }, [
      t('cardSizeMediumOption'),
    ]),
    el('option', { value: 'large', selected: settings.cardSize === 'large' }, [
      t('cardSizeLargeOption'),
    ]),
  ]);

  const remoteCheck = el('input', {
    id: 'cfg-remote-screenshot',
    type: 'checkbox',
    checked: settings.useRemoteScreenshot !== false,
    style: 'width: 18px; height: 18px; accent-color: var(--color-accent-primary); flex-shrink: 0;',
  });

  const passiveCheck = el('input', {
    id: 'cfg-passive-capture',
    type: 'checkbox',
    checked: settings.usePassiveCapture !== false,
    style: 'width: 18px; height: 18px; accent-color: var(--color-accent-primary); flex-shrink: 0;',
  });

  const scanBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-accent-soft tnum',
      disabled: isBusy || uncapturedCount === 0,
      onClick: () => {
        close();
        onScanMissing?.();
      },
    },
    [t('scanMissingBtn', { count: uncapturedCount })]
  );

  const verifyBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-secondary',
      disabled: isBusy,
      onClick: () => {
        close();
        onVerifyLinks();
      },
    },
    [t('verifyLinksBtn')]
  );

  const clearBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-secondary',
      style: 'color: var(--color-status-danger);',
      onClick: async () => {
        await onClearCache();
        close();
      },
    },
    [t('clearCacheBtn')]
  );

  const form = el(
    'form',
    {
      onSubmit: async (e) => {
        e.preventDefault();
        await onSaveSettings({
          language: languageSelect.value,
          theme: themeSelect.value,
          pageSize: Number(pageSizeSelect.value),
          cardSize: cardSizeSelect.value,
          useRemoteScreenshot: remoteCheck.checked,
          usePassiveCapture: passiveCheck.checked,
        });
        close();
      },
    },
    [
      el('div', { className: 'dialog-body' }, [
        el('div', { className: 'form-field' }, [
          el('label', { className: 'form-label', for: 'cfg-language' }, [t('languageLabel')]),
          languageSelect,
        ]),
        el('div', { className: 'form-field' }, [
          el('label', { className: 'form-label', for: 'cfg-theme' }, [t('appearanceLabel')]),
          themeSelect,
        ]),
        el('div', { className: 'form-field' }, [
          el('label', { className: 'form-label', for: 'cfg-pagesize' }, [
            t('defaultPageSizeLabel'),
          ]),
          pageSizeSelect,
        ]),
        el('div', { className: 'form-field' }, [
          el('label', { className: 'form-label', for: 'cfg-cardsize' }, [t('cardSizeLabel')]),
          cardSizeSelect,
        ]),
        el('label', { className: 'settings-row', for: 'cfg-remote-screenshot', style: 'cursor:pointer;' }, [
          el('div', { className: 'settings-row-info' }, [
            el('span', { className: 'settings-row-title' }, [t('remoteScreenshotTitle')]),
            el('span', { className: 'settings-row-desc' }, [t('remoteScreenshotDesc')]),
          ]),
          remoteCheck,
        ]),
        el('label', { className: 'settings-row', for: 'cfg-passive-capture', style: 'cursor:pointer;' }, [
          el('div', { className: 'settings-row-info' }, [
            el('span', { className: 'settings-row-title' }, [t('passiveCaptureTitle')]),
            el('span', { className: 'settings-row-desc' }, [t('passiveCaptureDesc')]),
          ]),
          passiveCheck,
        ]),
        el('div', { className: 'settings-row' }, [
          el('div', { className: 'settings-row-info' }, [
            el('span', { className: 'settings-row-title' }, [t('scannerRowTitle')]),
            el('span', { className: 'settings-row-desc' }, [t('scannerRowDesc')]),
          ]),
          scanBtn,
        ]),
        el('div', { className: 'settings-row' }, [
          el('div', { className: 'settings-row-info' }, [
            el('span', { className: 'settings-row-title' }, [t('linkHealthTitle')]),
            el('span', { className: 'settings-row-desc' }, [t('linkHealthDesc')]),
          ]),
          verifyBtn,
        ]),
        el('div', { className: 'settings-row' }, [
          el('div', { className: 'settings-row-info' }, [
            el('span', { className: 'settings-row-title' }, [t('localCacheTitle')]),
            el('span', { className: 'settings-row-desc' }, [t('localCacheDesc')]),
          ]),
          clearBtn,
        ]),
      ]),
      el('div', { className: 'dialog-footer' }, [
        el('button', { type: 'button', className: 'btn btn-secondary', onClick: close }, [
          t('cancel'),
        ]),
        el('button', { type: 'submit', className: 'btn btn-primary' }, [t('savePrefsBtn')]),
      ]),
    ]
  );

  dialog.appendChild(form);
  document.body.appendChild(dialog);
  dialog.showModal();
}
