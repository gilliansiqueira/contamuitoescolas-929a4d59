import { lazy, type ComponentType } from 'react';

export const RELOAD_KEY = 'cm:chunk-reload-at';
export const RELOAD_COOLDOWN_MS = 60_000;
export const LOAD_ERROR_EVENT = 'app:load-error';

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading (?:CSS )?chunk .+ failed|Unable to preload CSS/i.test(message);
}

export function canReload(last: string | null, now: number): boolean {
  if (last === null) return true;
  const timestamp = Number(last);
  return Number.isFinite(timestamp) && now - timestamp >= RELOAD_COOLDOWN_MS;
}

/** One ephemeral timestamp only: no account, financial or form data is stored. */
export function recoverChunkLoad(error: unknown): boolean {
  if (!isChunkLoadError(error) || typeof window === 'undefined') return false;
  try {
    const now = Date.now();
    if (!canReload(window.sessionStorage.getItem(RELOAD_KEY), now)) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    // Without a durable tab-scoped guard we must not risk a reload loop.
    return false;
  }
}

export function lazyWithReload<T extends ComponentType<any>>(loader: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      return await loader();
    } catch (error) {
      if (recoverChunkLoad(error)) return await new Promise<{ default: T }>(() => {});
      throw error;
    }
  });
}

/** Covers Vite's non-React imports too (PDF, spreadsheets and other utilities). */
export function installPreloadRecovery(): () => void {
  const handler = (event: Event) => {
    const error = (event as Event & { payload?: unknown }).payload;
    if (!isChunkLoadError(error)) return;
    if (recoverChunkLoad(error)) event.preventDefault();
    else window.dispatchEvent(new Event(LOAD_ERROR_EVENT));
  };
  window.addEventListener('vite:preloadError', handler);
  return () => window.removeEventListener('vite:preloadError', handler);
}
