import { storage } from '#imports';
import type { LocalAdapter, PushedAdapter } from './types';

const APP_STORAGE_KEY = 'local:execution-cache-app' as const;
const LOCAL_STORAGE_KEY = 'local:execution-cache-local' as const;

const appCacheItem = storage.defineItem<PushedAdapter[]>(APP_STORAGE_KEY, { fallback: [] });
const localCacheItem = storage.defineItem<LocalAdapter[]>(LOCAL_STORAGE_KEY, { fallback: [] });

class ExecutionCache {
  private pushed: PushedAdapter[] = [];
  private local: LocalAdapter[] = [];
  private isReady = false;

  async init() {
    if (this.isReady) return;
    const [pushed, local] = await Promise.all([
      appCacheItem.getValue(),
      localCacheItem.getValue(),
    ]);
    this.pushed = pushed ?? [];
    this.local = local ?? [];
    this.isReady = true;
  }

  getPushed(): PushedAdapter[] {
    return this.pushed;
  }

  getLocal(): LocalAdapter[] {
    return this.local;
  }

  getLatestPushed(): PushedAdapter | null {
    return this.pushed.length ? this.pushed[this.pushed.length - 1] : null;
  }

  getLatestLocal(): LocalAdapter | null {
    return this.local.length ? this.local[this.local.length - 1] : null;
  }

  async setPushed(units: PushedAdapter[]) {
    this.pushed = [...units];
    await appCacheItem.setValue(this.pushed);
  }

  async setLocal(units: LocalAdapter[]) {
    this.local = [...units];
    await localCacheItem.setValue(this.local);
  }

  async clearPushed() {
    await this.setPushed([]);
  }

  async clearLocal() {
    await this.setLocal([]);
  }
}

/** 监听应用推送缓存变化 */
export function watchPushedCache(callback: () => void): () => void {
  return appCacheItem.watch(() => callback());
}

/** 监听本地适配器缓存变化 */
export function watchLocalCache(callback: () => void): () => void {
  return localCacheItem.watch(() => callback());
}

export const executionCache = new ExecutionCache();
