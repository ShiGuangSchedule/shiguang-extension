<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import { browser } from 'wxt/browser';
import { showSidepanelToast } from '@/composables/useSidepanelToast';
import { useUserScriptPermission } from '@/composables/useUserScriptPermission';

const isFirefox = import.meta.env.FIREFOX;
const { hasPermission, checkPermission, requestPermission } = useUserScriptPermission();

function onFocus() {
  checkPermission();
}

onMounted(async () => {
  await checkPermission();
  window.addEventListener('focus', onFocus);
});

onUnmounted(() => {
  window.removeEventListener('focus', onFocus);
});

async function goToPermissionSettings() {
  const granted = await requestPermission();

  if (granted) {
    showSidepanelToast('已授予用户脚本权限');
  } else if (isFirefox) {
    showSidepanelToast('未授予用户脚本权限，请重试');
  } else {
    browser.tabs.create({ url: `chrome://extensions/?id=${browser.runtime.id}` });
    showSidepanelToast('请在页面中开启“允许运行用户脚本”权限');
  }
}
</script>

<template>
  <div v-if="!hasPermission" class="permission-bar">
    <var-icon name="alert-circle-outline" color="var(--color-warning)" size="18" />
    <span class="permission-text">需开启「允许用户脚本」权限才能执行导入</span>
    <var-button size="small" type="warning" @click="goToPermissionSettings">
      {{ isFirefox ? '授予权限' : '去开启' }}
    </var-button>
  </div>
</template>

<style scoped>
.permission-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background-color: var(--color-warning-container);
  color: var(--color-on-warning-container);
  border-top: 1px solid var(--color-outline-variant);
  flex-shrink: 0;
}

.permission-text {
  flex: 1;
  font-size: 12px;
  line-height: 1.4;
}
</style>
