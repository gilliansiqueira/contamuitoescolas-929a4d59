// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { canReload, isChunkLoadError, RELOAD_COOLDOWN_MS } from '@/lib/lazyWithReload';

describe('Recuperação após publicação', () => {
  it('permite uma primeira recarga automática', () => expect(canReload(null, 100_000)).toBe(true));
  it('não repete ao carregar outra tela com arquivo ausente', () => expect(canReload('100000', 100_001)).toBe(false));
  it('permite nova tentativa só após um minuto', () => {
    expect(canReload('100000', 159_999)).toBe(false);
    expect(canReload('100000', 100_000 + RELOAD_COOLDOWN_MS)).toBe(true);
  });
  it('não recarrega com relógio recuado ou marca inválida', () => {
    expect(canReload('100000', 90_000)).toBe(false);
    expect(canReload('invalida', 100_000)).toBe(false);
  });
  it.each([
    'Failed to fetch dynamically imported module: /assets/Dashboard-antigo.js',
    'error loading dynamically imported module',
    'Importing a module script failed.',
    'Loading chunk 5 failed.',
    'Unable to preload CSS for /assets/style.css',
  ])('reconhece arquivo ausente: %s', message => expect(isChunkLoadError(new TypeError(message))).toBe(true));
  it('não confunde erro de dados ou internet genérico com arquivo ausente', () => {
    expect(isChunkLoadError(new Error('Failed to fetch'))).toBe(false);
    expect(isChunkLoadError(new Error('permission denied'))).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });
});

describe('Guarda da recarga no navegador', () => {
  it('não recarrega quando a marca de proteção não pode ser salva', async () => {
    const { recoverChunkLoad } = await import('@/lib/lazyWithReload');
    const { vi } = await import('vitest');
    const reload = vi.fn();
    vi.stubGlobal('window', { sessionStorage: { getItem: () => null, setItem: () => { throw new Error('storage blocked'); } }, location: { reload } });
    try {
      expect(recoverChunkLoad(new Error('Failed to fetch dynamically imported module'))).toBe(false);
      expect(reload).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });
  it('salva a guarda antes de recarregar e conserva ao abrir outra tela', async () => {
    const { recoverChunkLoad } = await import('@/lib/lazyWithReload');
    const { vi } = await import('vitest');
    const storage = new Map<string, string>();
    const reload = vi.fn(() => { expect(storage.has('cm:chunk-reload-at')).toBe(true); });
    vi.stubGlobal('window', { sessionStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) }, location: { reload } });
    try {
      expect(recoverChunkLoad(new Error('Failed to fetch dynamically imported module'))).toBe(true);
      expect(recoverChunkLoad(new Error('Importing a module script failed'))).toBe(false);
      expect(reload).toHaveBeenCalledTimes(1);
    } finally { vi.unstubAllGlobals(); }
  });
});
