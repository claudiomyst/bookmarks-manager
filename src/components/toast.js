import { createIcon, el } from '../utils/dom.js';
import { t } from '../utils/i18n.js';

/**
 * Exibe uma notificação toast acessível no canto inferior direito.
 * @param {HTMLElement} container
 * @param {{ message: string, type?: 'info' | 'success' | 'error', durationMs?: number }} options
 */
export function showToast(container, { message, type = 'info', durationMs = 3600 }) {
  if (!container) return;

  const closeBtn = el(
    'button',
    {
      type: 'button',
      className: 'sep-action-btn',
      'aria-label': t('closeNotification'),
      onClick: () => toast.remove(),
    },
    [createIcon('x', 13)]
  );

  const toast = el('div', { className: `toast toast-${type}`, role: 'status' }, [
    el('span', {}, [message]),
    closeBtn,
  ]);

  container.appendChild(toast);

  // Limita a pilha a no máximo 3 toasts simultâneos
  while (container.children.length > 3) {
    container.firstElementChild?.remove();
  }

  if (durationMs > 0) {
    setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, durationMs);
  }
}
