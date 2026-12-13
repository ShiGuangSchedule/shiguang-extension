import { ref, watch, onMounted, onUnmounted } from 'vue';
import { browser } from 'wxt/browser';
import type { AdapterSource, AdapterUnit, LocalAdapter } from '@/modules/execution/types';
import {
  executionCache,
  watchPushedCache,
  watchLocalCache,
} from '@/modules/execution/cache';
import { useRepo } from '@/composables/useRepo';
import { showSidepanelToast } from '@/composables/useSidepanelToast';

export function useExecutionCache(source: AdapterSource) {
  const currentUnit = ref<AdapterUnit | null>(null);
  const isExecuting = ref(false);
  const hasUserScriptPermission = ref(false);

  const repo = source === 'local' ? useRepo() : null;

  /** 从仓库 id 重建本地缓存 */
  async function rebuildLocal(): Promise<void> {
    if (!repo) return;
    const selection = repo.selectedAdapter.value;
    if (!selection) return;

    const resolved = await repo.resolveAdapter(selection.schoolId, selection.adapterId);
    if (!resolved) {
      showSidepanelToast('未在仓库中找到该适配器');
      return;
    }

    const { view, code } = resolved;
    const unit: LocalAdapter = {
      name: `${view.school.name} - ${view.adapter.adapter_name}`,
      code,
      schoolId: view.school.id,
      adapterId: view.adapter.adapter_id,
      description: view.adapter.description,
      filePath: view.adapter.asset_js_path,
      importUrl: view.adapter.import_url,
      maintainer: view.adapter.maintainer,
      ref: {
        schoolId: view.school.id,
        adapterId: view.adapter.adapter_id,
        resourceFolder: view.school.resource_folder,
        assetJsPath: view.adapter.asset_js_path,
      },
    };
    await executionCache.setLocal([unit]);
  }

  async function refresh() {
    currentUnit.value = source === 'app'
      ? executionCache.getLatestPushed()
      : executionCache.getLatestLocal();
  }

  async function checkPermission() {
    try {
      if (import.meta.env.FIREFOX) {
        hasUserScriptPermission.value = await browser.permissions.contains({ permissions: ['userScripts'] });
      } else {
        hasUserScriptPermission.value = !!(browser as any).userScripts;
      }
    } catch (e) {
      console.error('[权限检测] 检测异常:', e);
      hasUserScriptPermission.value = false;
    }
  }

  function onFocus() {
    checkPermission();
  }

  let unwatch: (() => void) | null = null;

  onMounted(async () => {
    await executionCache.init();
    await refresh();
    await checkPermission();
    if (repo) {
      await rebuildLocal();
      await refresh();
      unwatch = watchLocalCache(refresh);
    } else {
      unwatch = watchPushedCache(refresh);
    }
    window.addEventListener('focus', onFocus);
  });

  onUnmounted(() => {
    unwatch?.();
    window.removeEventListener('focus', onFocus);
  });

  if (repo) {
    watch(
      () => [repo.selectedAdapter.value?.schoolId, repo.selectedAdapter.value?.adapterId],
      async () => {
        await rebuildLocal();
        await refresh();
      },
    );

    watch(
      () => repo.fileChangeSignal.value,
      async () => {
        await rebuildLocal();
        await refresh();
      },
    );
  }

  /** 手动刷新本地适配器 */
  async function reload() {
    await rebuildLocal();
    await refresh();
    showSidepanelToast('已刷新');
  }

  function openImportUrl() {
    if (currentUnit.value?.importUrl) {
      browser.tabs.create({ url: currentUnit.value.importUrl });
    }
  }

  async function executeAdapter() {
    if (!currentUnit.value || isExecuting.value) return;
    if (!hasUserScriptPermission.value) {
      showSidepanelToast('请先开启用户脚本权限');
      return;
    }

    isExecuting.value = true;
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (!tab?.id) {
        showSidepanelToast('没有找到当前激活的页面');
        return;
      }

      showSidepanelToast('正在执行适配器...');
      const response: any = await browser.tabs.sendMessage(tab.id, {
        type: 'TEST_ADAPTER_CODE',
        data: currentUnit.value.code,
      });

      if (!response?.success) {
        showSidepanelToast('执行失败: ' + (response?.error || '未知错误'));
      }
    } catch (e: any) {
      showSidepanelToast('执行异常: ' + (e.message || '未知错误'));
    } finally {
      isExecuting.value = false;
    }
  }

  return {
    currentUnit,
    isExecuting,
    hasUserScriptPermission,
    refresh,
    reload,
    openImportUrl,
    executeAdapter,
  };
}
