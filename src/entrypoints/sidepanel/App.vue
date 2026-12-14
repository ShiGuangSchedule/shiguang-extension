<!-- src/entrypoints/sidepanel/App.vue -->
<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import BridgeUI from '@/components/BridgeUI.vue';
import SidepanelToast from '@/components/SidepanelToast.vue';
import WsConnectionCard from '@/components/WsConnectionCard.vue';
import ExecutionCacheCard from '@/components/ExecutionCacheCard.vue';
import RepoSelector from '@/components/RepoSelector.vue';
import PermissionBar from '@/components/PermissionBar.vue';
import { connect, disconnect } from '@/modules/ws';
import { useRepo } from '@/composables/useRepo';
import { exportStrategyItem, developerModeItem, type ExportStrategy } from '@/modules/storage';

const strategy = ref<ExportStrategy>('file');
const developerMode = ref(false);
const currentView = ref<'home' | 'repo'>('home');

onMounted(async () => {
  const [savedStrategy, savedDeveloperMode] = await Promise.all([
    exportStrategyItem.getValue(),
    developerModeItem.getValue(),
  ]);
  strategy.value = savedStrategy;
  developerMode.value = savedDeveloperMode;
  try {
    await connect();
  } catch (e: any) {
    console.warn('[WS] 启动时连接失败:', e.message, '— 请检查桌面应用是否运行、端口与 API Key 是否正确');
  }
});

onUnmounted(() => {
  disconnect();
});

async function selectStrategy(val: ExportStrategy) {
  strategy.value = val;
  await exportStrategyItem.setValue(val);
}

async function toggleDeveloperMode(value: boolean) {
  developerMode.value = value;
  await developerModeItem.setValue(value);
  if (!value) currentView.value = 'home';
}

const repo = useRepo();
function handleAdapterSelect(schoolId: string, adapterId: string) {
  repo.selectAdapter(schoolId, adapterId);
  currentView.value = 'home';
}

async function openRepo() {
  if (!repo.repoHandle.value && repo.hasSavedHandle.value) {
    await repo.restoreSavedRepo();
  }
  currentView.value = 'repo';
}
</script>

<template>
  <div class="sidepanel-container">
    <BridgeUI />
    <SidepanelToast />

    <header class="sidepanel-header">
      <h2>拾光扩展</h2>
      <div class="developer-toggle">
        <span class="developer-label">开发者</span>
        <var-switch
          :model-value="developerMode"
          @update:model-value="toggleDeveloperMode"
        />
      </div>
    </header>

    <main class="sidepanel-content">
      <!-- 主页 -->
      <div v-if="currentView === 'home'" class="view-pane">
        <div class="strategy-section">
          <div class="section-title">导出策略</div>
          <var-button-group type="default" style="width: 100%;">
            <var-button
              :type="strategy === 'file' ? 'primary' : 'default'"
              style="flex: 1;"
              @click="selectStrategy('file')"
            >
              导出本地文件
            </var-button>
            <var-button
              :type="strategy === 'app' ? 'primary' : 'default'"
              style="flex: 1;"
              @click="selectStrategy('app')"
            >
              推送至应用
            </var-button>
          </var-button-group>
        </div>

        <div class="section-gap">
          <WsConnectionCard />
        </div>

        <div class="section-gap">
          <ExecutionCacheCard source="app" title="执行适配器 · 应用推送" empty-text="暂无应用推送的适配代码" />
        </div>

        <div v-if="developerMode" class="section-gap">
          <ExecutionCacheCard
            source="local"
            title="执行适配器 · 本地文件"
            empty-text="暂无本地载入的适配代码"
            hardcore
            @open-repo="openRepo"
          />
        </div>
      </div>

      <!-- 仓库管理整页 -->
      <div v-else class="repo-view">
        <div class="repo-topbar">
          <var-button text @click="currentView = 'home'">
            <var-icon name="chevron-left" size="20" /> 返回主页
          </var-button>
          <span class="repo-title">本地仓库</span>
        </div>
        <div class="repo-body">
          <RepoSelector @select="handleAdapterSelect" />
        </div>
      </div>
    </main>

    <PermissionBar />
  </div>
</template>

<style scoped>
.sidepanel-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: var(--color-body);
  box-sizing: border-box;
  overflow: hidden;
}

.sidepanel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background-color: var(--color-surface);
  border-bottom: 1px solid var(--color-outline-variant);
  flex-shrink: 0;
}

.sidepanel-header h2 {
  font-size: 15px;
  font-weight: bold;
  margin: 0;
  color: var(--color-text);
}

.developer-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
}

.developer-label {
  font-size: 12px;
  color: var(--color-text-description);
}

.sidepanel-content {
  flex: 1;
  min-height: 0;
  position: relative;
  display: flex;
  flex-direction: column;
}

.view-pane {
  padding: 12px;
  overflow-y: auto;
  flex: 1;
}

.strategy-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.section-gap {
  margin-top: 16px;
}

.repo-view {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.repo-topbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background-color: var(--color-surface);
  border-bottom: 1px solid var(--color-outline-variant);
  flex-shrink: 0;
}

.repo-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.repo-body {
  position: relative;
  flex: 1;
  min-height: 0;
}
</style>
