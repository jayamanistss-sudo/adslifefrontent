import { lazy, type ComponentType } from 'react';

const RELOAD_FLAG = 'adslife-chunk-reload';

/**
 * React.lazy for route pages, so each page's code (and heavy libraries only
 * it uses: ag-grid, recharts, leaflet, the QR scanner...) downloads when the
 * page is opened instead of in one bundle every visitor waits for.
 *
 * Recovers from stale deploys: a tab opened before a deploy still points at
 * the old hashed chunk files, which the new deploy replaced, so its next
 * page load fails with "Failed to fetch dynamically imported module".
 * Reload once to pick up the new index.html; if it fails again right after,
 * let the error boundary show it rather than looping.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const mod = await load();
      try { sessionStorage.removeItem(RELOAD_FLAG); } catch { /* storage blocked */ }
      return mod;
    } catch (err) {
      let alreadyReloaded = true;
      try {
        alreadyReloaded = sessionStorage.getItem(RELOAD_FLAG) === '1';
        if (!alreadyReloaded) sessionStorage.setItem(RELOAD_FLAG, '1');
      } catch { /* storage blocked: don't risk a reload loop */ }
      if (!alreadyReloaded) {
        window.location.reload();
        return new Promise<never>(() => {}); // stay suspended until the reload
      }
      throw err;
    }
  });
}
