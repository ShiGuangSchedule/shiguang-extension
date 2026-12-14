<script setup lang="ts">
import { computed } from 'vue';
import { useExecutionCache } from '@/composables/useExecutionCache';
import { useRepo } from '@/composables/useRepo';
import type { AdapterSource } from '@/modules/execution/types';

const props = defineProps<{
  source: AdapterSource;
  title: string;
  emptyText: string;
  hardcore?: boolean;
}>();

const emit = defineEmits<{
  (e: 'open-repo'): void;
}>();

const {
  currentUnit,
  isExecuting,
  hasUserScriptPermission,
  reload,
  openImportUrl,
  executeAdapter,
} = useExecutionCache(props.source);

const repo = props.source === 'local' ? useRepo() : null;

const hasRepo = computed(() => !!(repo?.repoHandle.value || repo?.hasSavedHandle.value));

async function selectDirectory() {
  if (!repo) return;
  if (!repo.repoHandle.value && repo.hasSavedHandle.value) {
    await repo.restoreSavedRepo();
    return;
  }
  const ok = await repo.selectAndInitRepo();
  console.log('[Repo] selectDirectory 结果:', ok, ', isSnapshotFallback:', repo.isSnapshotFallback(), ', hasRepo:', hasRepo.value);
  if (ok && repo.isSnapshotFallback()) {
    emit('open-repo');
  }
}

function openRepoList() {
  emit('open-repo');
}
</script>

<template>
  <div class="cache-section">
    <div class="section-title">{{ title }}</div>

    <div class="cache-card">
      <div class="cache-info">
        <div class="cache-text">
          <div class="cache-name">
            {{ currentUnit ? currentUnit.name : emptyText }}
          </div>
          <div v-if="currentUnit?.maintainer" class="cache-meta">
            维护者：{{ currentUnit.maintainer }}
          </div>
        </div>

        <var-button
          v-if="currentUnit?.importUrl"
          text
          type="primary"
          size="small"
          class="jump-btn"
          @click="openImportUrl"
        >
          前往教务系统
          <var-icon name="chevron-right" size="16" style="margin-left: 2px;" />
        </var-button>
      </div>

      <div v-if="hardcore && currentUnit && 'ref' in currentUnit" class="hardcore-info">
        <div class="meta-row">
          <span class="meta-key">学校 id</span>
          <span class="meta-value">{{ currentUnit.schoolId }}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">适配器 id</span>
          <span class="meta-value">{{ currentUnit.adapterId }}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">描述</span>
          <span class="meta-value">{{ currentUnit.description || '暂无描述' }}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">文件路径</span>
          <span class="meta-value mono">{{ currentUnit.filePath }}</span>
        </div>
      </div>

      <div v-if="hardcore" class="repo-actions">
        <template v-if="!hasRepo">
          <var-button block :loading="repo?.isLoading.value" @click="selectDirectory">
            <template #icon><var-icon name="folder-open" /></template>
            选择目录
          </var-button>
        </template>
        <template v-else>
          <var-button block @click="selectDirectory">
            <template #icon><var-icon name="folder" /></template>
            修改目录
          </var-button>
          <var-button block type="primary" @click="openRepoList">
            <template #icon><var-icon name="format-list-checkbox" /></template>
            仓库列表
          </var-button>
        </template>
      </div>

      <div class="action-row">
        <var-button
          v-if="hardcore"
          class="reload-btn"
          :disabled="!currentUnit"
          @click="reload"
        >
          <var-icon name="refresh" size="18" />
        </var-button>
        <var-button
          class="execute-btn"
          type="primary"
          block
          :disabled="!currentUnit || !hasUserScriptPermission"
          :loading="isExecuting"
          @click="executeAdapter"
        >
          开始导入
        </var-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cache-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.cache-card {
  background-color: var(--color-surface-container);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cache-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 24px;
}

.cache-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.cache-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text);
  word-break: break-all;
}

.cache-meta {
  font-size: 12px;
  color: var(--color-text-description);
}

.jump-btn {
  flex-shrink: 0;
  padding: 0;
}

.hardcore-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background-color: var(--color-surface-container-low);
  border-radius: 8px;
}

.meta-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  line-height: 1.5;
}

.meta-key {
  flex-shrink: 0;
  width: 64px;
  color: var(--color-text-description);
}

.meta-value {
  flex: 1;
  color: var(--color-text);
  word-break: break-all;
}

.meta-value.mono {
  font-family: monospace;
}

.repo-actions {
  display: flex;
  gap: 8px;
}

.action-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.reload-btn {
  flex-shrink: 0;
  min-width: 44px;
  padding: 0 12px;
}

.execute-btn {
  flex: 1;
}
</style>
