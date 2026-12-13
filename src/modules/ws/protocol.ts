import { fromBinary, toBinary, type Message } from '@bufbuild/protobuf';
import type { GenMessage } from '@bufbuild/protobuf/codegenv2';
import { NotificationType } from 'vscode-jsonrpc/browser';
import {
  AppToExtensionMethod,
  ExtensionToAppMethod,
} from '@/gen/browser_extension_bridge_pb';

/** 通知参数，payload 为 protobuf 二进制的 base64 文本 */
export interface PayloadParam {
  payload: string;
}

const methodName = (enumObject: object, value: number): string =>
  (enumObject as Record<number, string>)[value].toLowerCase();

export const Method = {
  SYNC_APP_ENVIRONMENT: methodName(AppToExtensionMethod, AppToExtensionMethod.SYNC_APP_ENVIRONMENT),
  EXECUTE_ADAPTER: methodName(AppToExtensionMethod, AppToExtensionMethod.EXECUTE_ADAPTER),
  COURSE_TABLE_RESULT: methodName(ExtensionToAppMethod, ExtensionToAppMethod.COURSE_TABLE_RESULT),
  REPORT_LOG: methodName(ExtensionToAppMethod, ExtensionToAppMethod.REPORT_LOG),
  SYNC_EXTENSION_ENVIRONMENT: methodName(ExtensionToAppMethod, ExtensionToAppMethod.SYNC_EXTENSION_ENVIRONMENT),
} as const;

export const Notifications = {
  SYNC_APP_ENVIRONMENT: new NotificationType<PayloadParam, void>(Method.SYNC_APP_ENVIRONMENT),
  EXECUTE_ADAPTER: new NotificationType<PayloadParam, void>(Method.EXECUTE_ADAPTER),
  COURSE_TABLE_RESULT: new NotificationType<PayloadParam, void>(Method.COURSE_TABLE_RESULT),
  REPORT_LOG: new NotificationType<PayloadParam, void>(Method.REPORT_LOG),
  SYNC_EXTENSION_ENVIRONMENT: new NotificationType<PayloadParam, void>(Method.SYNC_EXTENSION_ENVIRONMENT),
} as const;

/** protobuf 消息编码为 base64 */
export function encodePayload<T extends Message>(schema: GenMessage<T>, message: T): string {
  const bytes = toBinary(schema, message);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** base64 解码为 protobuf 消息 */
export function decodePayload<T extends Message>(schema: GenMessage<T>, payload: string): T {
  const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0));
  return fromBinary(schema, bytes);
}
