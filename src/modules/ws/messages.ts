import { create } from '@bufbuild/protobuf';
import type { MessageConnection } from 'vscode-jsonrpc/browser';
import {
  CourseTableResultSchema,
  ExtensionEnvironmentSchema,
  ExecuteAdapterCommandSchema,
  AppEnvironmentSchema,
} from '@/gen/browser_extension_bridge_pb';
import { getRpcConnection } from './rpc';
import { Notifications, encodePayload, decodePayload } from './protocol';
import { executionCache } from '@/modules/execution/cache';
import { wsState } from './state';
import type { CourseTableImportModel } from '@/modules/adapter-export/types';

/** 注册入站通知处理器 */
export function registerHandlers(connection: MessageConnection): void {
  connection.onNotification(Notifications.EXECUTE_ADAPTER, ({ payload }) => {
    const command = decodePayload(ExecuteAdapterCommandSchema, payload);
    executionCache.setPushed([{
      name: command.adapterName || '软件推送适配',
      code: command.adapterCode,
      importUrl: command.targetUrl || undefined,
      maintainer: command.maintainer || undefined,
    }]).catch((e) => console.error('[WS] 缓存适配器失败:', e));
  });

  connection.onNotification(Notifications.SYNC_APP_ENVIRONMENT, ({ payload }) => {
    const env = decodePayload(AppEnvironmentSchema, payload);
    wsState.appVersion = env.appVersion;
    wsState.platform = env.platform;
  });
}

/** 上报插件环境信息 */
export function sendExtensionEnvironment(): void {
  const env = create(ExtensionEnvironmentSchema, {
    browserName: import.meta.env.BROWSER,
    extensionVersion: browser.runtime.getManifest().version,
  });
  getRpcConnection()?.sendNotification(
    Notifications.SYNC_EXTENSION_ENVIRONMENT,
    { payload: encodePayload(ExtensionEnvironmentSchema, env) },
  );
}

/** 上报课表数据 */
export function sendCourseTableResult(data: CourseTableImportModel): void {
  const result = create(CourseTableResultSchema, { json: JSON.stringify(data) });
  getRpcConnection()?.sendNotification(
    Notifications.COURSE_TABLE_RESULT,
    { payload: encodePayload(CourseTableResultSchema, result) },
  );
}
