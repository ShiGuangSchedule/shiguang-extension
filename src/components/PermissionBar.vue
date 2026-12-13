<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { browser } from 'wxt/browser';
import { showSidepanelToast } from '@/composables/useSidepanelToast';

const hasPermission = ref(false);

async function checkPermission() {
  try {
    if (import.meta.env.FIREFOX) {
      hasPermission.value = await browser.permissions.contains({ permissions: ['userScripts'] });
    } else {
      hasPermission.value = !!(browser as any).userScripts;
    }
  } catch (e) {
    console.error('[权限检测] 检测异常:', e);
    hasPermission.value = false;
  }
}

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

function goToPermissionSettings() {
  if (import.meta.env.FIREFOX) {
    browser.tabs.create({ url: 'about:addons' });
    showSidepanelToast('请在附加组件管理器中，找到拾光并授予权限');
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
    <var-button size="small" type="warning" @click="goToPermissionSettings">去开启</var-button>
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
