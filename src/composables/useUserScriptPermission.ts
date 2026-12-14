import { ref } from 'vue';
import { browser } from 'wxt/browser';

const hasPermission = ref(false);

async function checkPermission(): Promise<boolean> {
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
  return hasPermission.value;
}

async function requestPermission(): Promise<boolean> {
  try {
    if (import.meta.env.FIREFOX) {
      const granted = await browser.permissions.request({ permissions: ['userScripts'] });
      hasPermission.value = granted;
      return granted;
    }

    await checkPermission();
    return hasPermission.value;
  } catch (e) {
    console.error('[权限请求] 请求异常:', e);
    hasPermission.value = false;
    return false;
  }
}

export function useUserScriptPermission() {
  return {
    hasPermission,
    checkPermission,
    requestPermission,
  };
}
