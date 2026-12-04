/// <reference types="vite-plugin-pwa/client" />
import { registerSW } from 'virtual:pwa-register';
import { h } from './ui/dom';
import { t } from './ui/i18n';

/**
 * Installs the service worker that caches the whole app, and tells the player
 * once it is safe to go offline.
 */
export function registerOffline(): void {
  registerSW({
    immediate: true,
    onOfflineReady() {
      const toast = h('div', { class: 'toast', role: 'status' }, t('app.offlineReady'));
      document.body.append(toast);
      window.setTimeout(() => toast.remove(), 4000);
    },
  });
}
