import { load } from 'js-yaml';
import type {
  LocalRootIndex,
  LocalAdaptersFile,
  LocalAdapterView,
} from './types';

const IDB_NAME = 'shiguang-adapter';
const IDB_STORE = 'handles';
const IDB_KEY = 'repo-dir';

export interface RepoSource {
  kind: 'handle' | 'snapshot';
  handle?: FileSystemDirectoryHandle;
  files?: Map<string, string>;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function isSnapshotFallback(): boolean {
  return import.meta.env.FIREFOX;
}

export function isFileSystemAccessSupported(): boolean {
  return !isSnapshotFallback();
}

export async function pickRepoDirectory(): Promise<FileSystemDirectoryHandle> {
  const handle: FileSystemDirectoryHandle = await (window as any).showDirectoryPicker(
    { mode: 'read' },
  );
  await idbSet(IDB_KEY, handle);
  return handle;
}

export function pickRepoSnapshot(): Promise<RepoSource | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.setAttribute('webkitdirectory', '');
    (input as any).webkitdirectory = true;
    input.multiple = true;
    input.style.display = 'none';

    let settled = false;
    let reading = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (input.parentNode) input.parentNode.removeChild(input);
      input.removeEventListener('change', onChange);
      input.removeEventListener('cancel', onCancel);
      if (timeoutId !== null) clearTimeout(timeoutId);
    };

    const finish = (result: RepoSource | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    async function onChange() {
      const fileList = input.files;
      if (!fileList || fileList.length === 0) {
        finish(null);
        return;
      }
      try {
        reading = true;
        if (timeoutId !== null) clearTimeout(timeoutId);
        const files = new Map<string, string>();
        const all = Array.from(fileList);
        const stripRoot = (p: string) => {
          const parts = p.split('\\').join('/').split('/').filter(Boolean);
          return parts.length > 1 ? parts.slice(1).join('/') : parts.join('/');
        };
        for (const file of all) {
          const raw = (file as any).webkitRelativePath || file.name;
          const normalized = stripRoot(raw);
          try {
            files.set(normalized, await file.text());
          } catch {}
        }
        finish({ kind: 'snapshot', files });
      } catch {
        finish(null);
      }
    }

    function onCancel() {
      if (!reading) finish(null);
    }

    input.addEventListener('change', onChange);
    input.addEventListener('cancel', onCancel);
    timeoutId = setTimeout(() => finish(null), 60000);
    document.body.appendChild(input);
    input.click();
  });
}

export async function getSavedRepoHandle(): Promise<FileSystemDirectoryHandle | null> {
  const handle = await idbGet<FileSystemDirectoryHandle>(IDB_KEY);
  return handle ?? null;
}

export async function verifyPermission(
  handle: FileSystemDirectoryHandle,
): Promise<boolean> {
  const opts = { mode: 'read' as const };
  if ((await (handle as any).queryPermission(opts)) === 'granted') return true;
  if ((await (handle as any).requestPermission(opts)) === 'granted') return true;
  return false;
}

export function handleToSource(handle: FileSystemDirectoryHandle): RepoSource {
  return { kind: 'handle', handle };
}

function normalizePath(path: string): string {
  return path.split('\\').join('/').split('/').filter(Boolean).join('/');
}

async function readTextFile(
  source: RepoSource,
  path: string,
): Promise<string> {
  const normalized = normalizePath(path);

  if (source.kind === 'snapshot') {
    const content = source.files?.get(normalized);
    if (content === undefined) {
      throw new Error(`快照中找不到文件: ${normalized}`);
    }
    return content;
  }

  const handle = source.handle;
  if (!handle) {
    throw new Error('仓库句柄为空');
  }

  const segments = normalized.split('/');
  let current: FileSystemDirectoryHandle = handle;

  for (let i = 0; i < segments.length - 1; i++) {
    const segment = segments[i];
    if (!segment) continue;
    current = await current.getDirectoryHandle(segment);
  }

  const fileName = segments[segments.length - 1];
  if (!fileName) {
    throw new Error(`无效的文件路径: ${path}`);
  }

  const fileHandle = await current.getFileHandle(fileName);
  const file = await fileHandle.getFile();
  return await file.text();
}

export async function loadAdapterList(
  source: RepoSource,
): Promise<LocalAdapterView[]> {
  const rootText = await readTextFile(source, 'index/root_index.yaml');
  const root = load(rootText) as LocalRootIndex;
  if (!root?.schools) return [];

  const result: LocalAdapterView[] = [];
  for (const school of root.schools) {
    try {
      const adaptersPath = `resources/${school.resource_folder}/adapters.yaml`;
      const adaptersText = await readTextFile(source, adaptersPath);
      const adaptersFile = load(adaptersText) as LocalAdaptersFile;
      if (!adaptersFile?.adapters) continue;
      for (const adapter of adaptersFile.adapters) {
        result.push({ adapter, school });
      }
    } catch (e) {
      console.warn(`[repo] 读取 ${school.name} 的 adapters 失败:`, e);
    }
  }
  return result;
}

export async function loadAdapterCode(
  source: RepoSource,
  view: LocalAdapterView,
): Promise<string> {
  const path = `resources/${view.school.resource_folder}/${view.adapter.asset_js_path}`;
  return await readTextFile(source, path);
}

/** 按学校 id + 适配器 id 从仓库查出完整视图 */
export async function loadAdapterView(
  source: RepoSource,
  schoolId: string,
  adapterId: string,
): Promise<LocalAdapterView | null> {
  const list = await loadAdapterList(source);
  return list.find(
    (item) => item.school.id === schoolId && item.adapter.adapter_id === adapterId,
  ) ?? null;
}

/** 按学校文件夹 + 适配器 id 读取最新元数据（yaml 热更新用） */
export async function loadAdapterMeta(
  source: RepoSource,
  resourceFolder: string,
  adapterId: string,
): Promise<Pick<LocalAdapterView['adapter'], 'adapter_name' | 'description' | 'maintainer' | 'import_url' | 'asset_js_path'> | null> {
  try {
    const adaptersText = await readTextFile(source, `resources/${resourceFolder}/adapters.yaml`);
    const adaptersFile = load(adaptersText) as LocalAdaptersFile;
    const adapter = adaptersFile?.adapters?.find((item) => item.adapter_id === adapterId);
    if (!adapter) return null;
    return {
      adapter_name: adapter.adapter_name,
      description: adapter.description,
      maintainer: adapter.maintainer,
      import_url: adapter.import_url,
      asset_js_path: adapter.asset_js_path,
    };
  } catch (e) {
    console.warn('[repo] 读取适配器元数据失败:', e);
    return null;
  }
}

export function watchRepoDirectory(
  source: RepoSource,
  onUpdate: () => void
): () => void {
  if (source.kind !== 'handle' || !source.handle) {
    return () => {};
  }

  if (typeof window === 'undefined' || !('FileSystemObserver' in window)) {
    return () => {};
  }

  try {
    const observer = new (window as any).FileSystemObserver((records: any[]) => {
      if (records && records.length > 0) {
        onUpdate();
      }
    });

    observer.observe(source.handle, { recursive: true });

    return () => {
      try {
        observer.disconnect();
      } catch {
        // 忽略断开时的异常
      }
    };
  } catch (e) {
    console.warn('[repo] 目录监听初始化失败，将仅依赖手动刷新');
    return () => {};
  }
}
