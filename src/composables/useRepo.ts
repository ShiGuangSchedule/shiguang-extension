import { ref, shallowRef, computed } from 'vue';
import type { LocalAdapterView, LocalSchoolEntry } from '@/modules/repo/types';
import {
  isFileSystemAccessSupported,
  isSnapshotFallback,
  pickRepoDirectory,
  pickRepoSnapshot,
  getSavedRepoHandle,
  verifyPermission,
  handleToSource,
  type RepoSource,
  loadAdapterList,
  loadAdapterCode,
  loadAdapterMeta,
  loadAdapterView,
  watchRepoDirectory,
} from '@/modules/repo/repository';

const isSupported = isFileSystemAccessSupported();
const repoSource = shallowRef<RepoSource | null>(null);
const adapterList = ref<LocalAdapterView[]>([]);
const isLoading = ref<boolean>(false);
const errorMessage = ref<string | null>(null);
const hasSavedHandle = ref<boolean>(false);

let unwatchRepo: (() => void) | null = null;
let refreshTimer: any = null;

/** 文件变化信号 */
const fileChangeSignal = ref(0);
let changeTimer: any = null;

export interface AdapterSelection { schoolId: string; adapterId: string }
/** 当前选中的适配器 */
const selectedAdapter = ref<AdapterSelection | null>(null);

export function useRepo() {
  async function checkSavedHandle() {
    if (!isSupported) return;
    try {
      const handle = await getSavedRepoHandle();
      hasSavedHandle.value = !!handle;
    } catch {
      hasSavedHandle.value = false;
    }
  }

  async function fetchData(source: RepoSource, silent = false) {
    if (!silent) isLoading.value = true;
    try {
      errorMessage.value = null;
      const list = await loadAdapterList(source);
      adapterList.value = list;
    } catch (e: any) {
      console.error('[useRepo] 加载仓库失败:', e);
      if (!silent) errorMessage.value = e?.message || '加载仓库失败';
    } finally {
      if (!silent) isLoading.value = false;
    }
  }

  function setupWatcher(source: RepoSource) {
    // 清理旧监听
    if (unwatchRepo) {
      unwatchRepo();
      unwatchRepo = null;
    }

    unwatchRepo = watchRepoDirectory(source, () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(async () => {
        await fetchData(source, true);
        if (changeTimer) clearTimeout(changeTimer);
        changeTimer = setTimeout(() => {
          fileChangeSignal.value += 1;
        }, 300);
      }, 300);
    });
  }

  async function refreshRepo() {
    if (isSnapshotFallback()) {
      await selectAndInitRepo();
      return;
    }
    if (!repoSource.value) return;
    await fetchData(repoSource.value, false);
  }

  async function restoreSavedRepo() {
    if (!isSupported) return;
    try {
      isLoading.value = true;
      errorMessage.value = null;

      const handle = await getSavedRepoHandle();
      if (!handle) {
        throw new Error('没有找到历史保存的目录记录');
      }

      const hasPerm = await verifyPermission(handle);
      if (!hasPerm) {
        throw new Error('未获得该目录的读取权限，请重新选择');
      }

      const source = handleToSource(handle);
      repoSource.value = source;
      await fetchData(source, true);

      setupWatcher(source);
    } catch (e: any) {
      console.error('[useRepo] 恢复历史仓库失败:', e);
      errorMessage.value = e?.message || '恢复历史仓库失败';
    } finally {
      isLoading.value = false;
    }
  }

  /** 选择新目录，成功返回 true */
  async function selectAndInitRepo(): Promise<boolean> {
    try {
      isLoading.value = true;
      errorMessage.value = null;

      let source: RepoSource | null;

      if (isSnapshotFallback()) {
        source = await pickRepoSnapshot();
        console.log('[Repo] snapshot 选择结果:', source ? `文件数 ${source.files?.size}` : 'null(取消)');
        if (!source) {
          return false;
        }
      } else {
        const handle = await pickRepoDirectory();
        const hasPerm = await verifyPermission(handle);
        if (!hasPerm) {
          throw new Error('未获得该目录的读取权限');
        }
        source = handleToSource(handle);
      }

      repoSource.value = source;
      await fetchData(source, true);
      hasSavedHandle.value = source.kind === 'handle';

      setupWatcher(source);
      console.log('[Repo] 初始化完成, repoSource.kind =', repoSource.value?.kind, ', 适配器数 =', adapterList.value.length, ', error =', errorMessage.value);
      return !errorMessage.value;
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        console.error('[useRepo] 选择仓库目录失败:', e);
        errorMessage.value = e?.message || '选择目录失败';
      } else {
        console.log('[Repo] 用户取消了目录选择 (AbortError)');
      }
      return false;
    } finally {
      isLoading.value = false;
    }
  }

  /** 按分类归组适配器 */
  const categorizedAdapters = computed(() => {
    const categories = {
      BACHELOR_AND_ASSOCIATE: [] as LocalAdapterView[],
      POSTGRADUATE: [] as LocalAdapterView[],
      GENERAL_TOOL: [] as LocalAdapterView[],
    };

    if (!Array.isArray(adapterList.value)) {
      return categories;
    }

    for (const item of adapterList.value) {
      if (!item || !item.adapter) continue;
      const cat = item.adapter.category;
      if (cat && categories[cat as keyof typeof categories]) {
        categories[cat as keyof typeof categories].push(item);
      } else {
        categories.GENERAL_TOOL.push(item);
      }
    }

    return categories;
  });

  /** 学校列表（去重并排序） */
  const sortedSchools = computed(() => {
    const schoolMap = new Map<string, LocalSchoolEntry>();
    if (Array.isArray(adapterList.value)) {
      for (const item of adapterList.value) {
        if (!item || !item.school) continue;
        const sId = item.school.id || item.school.name;
        if (!schoolMap.has(sId)) {
          schoolMap.set(sId, item.school);
        }
      }
    }

    const schools = Array.from(schoolMap.values());
    schools.sort((a, b) => {
      const initialCompare = (a.initial || '').localeCompare(b.initial || '');
      if (initialCompare !== 0) return initialCompare;
      return (a.name || '').localeCompare(b.name || '', 'zh-CN');
    });

    return schools;
  });

  async function getAdapterMeta(resourceFolder: string, adapterId: string) {
    if (!repoSource.value) return null;
    return await loadAdapterMeta(repoSource.value, resourceFolder, adapterId);
  }

  async function restoreRepoForBackground(): Promise<RepoSource | null> {
    if (repoSource.value) return repoSource.value;
    if (!isSupported) return null;
    const handle = await getSavedRepoHandle();
    if (!handle) return null;
    const ok = await verifyPermission(handle);
    return ok ? handleToSource(handle) : null;
  }

  const repoHandle = computed(() => repoSource.value);

  /** 选中适配器 */
  function selectAdapter(schoolId: string, adapterId: string) {
    selectedAdapter.value = { schoolId, adapterId };
  }

  async function resolveAdapter(schoolId: string, adapterId: string) {
    const source = await restoreRepoForBackground();
    if (!source) return null;
    const view = await loadAdapterView(source, schoolId, adapterId);
    if (!view) return null;
    const code = await loadAdapterCode(source, view);
    return { view, code };
  }

  // 初始化检查
  checkSavedHandle();

  return {
    isSupported,
    isSnapshotFallback,
    repoHandle,
    adapterList,
    categorizedAdapters,
    sortedSchools,
    isLoading,
    errorMessage,
    hasSavedHandle,
    restoreSavedRepo,
    selectAndInitRepo,
    getAdapterMeta,
    restoreRepoForBackground,
    selectAdapter,
    selectedAdapter,
    resolveAdapter,
    fileChangeSignal,
    refreshRepo,
  };
}
