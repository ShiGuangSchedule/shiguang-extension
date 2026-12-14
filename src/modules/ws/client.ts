import { createMessageConnection, type Logger, type MessageConnection } from 'vscode-jsonrpc/browser';
import { wsConnection } from './connection';
import { wsPortItem, wsApiKeyItem } from '@/modules/storage';
import { wsState } from './state';
import { registerHandlers, sendExtensionEnvironment } from './messages';
import { getRpcConnection, setRpcConnection } from './rpc';

const BRIDGE_PATH = '/shiguang-bridge';

const rpcLogger: Logger = {
  error: (message) => console.error('[RPC]', message),
  warn: (message) => console.warn('[RPC]', message),
  info: () => {},
  log: () => {},
};

/** 使用指定配置建立连接 */
export async function connectWith(port: number, apiKey: string): Promise<void> {
  console.log('[WS] connectWith: 端口 =', port, ', API Key 已配置 =', !!apiKey);
  if (!apiKey) {
    console.error('[WS] API Key 为空，终止连接');
    throw new Error('WebSocket API Key 未配置');
  }

  const url = `ws://127.0.0.1:${port}${BRIDGE_PATH}?apiKey=${encodeURIComponent(apiKey)}`;

  await wsConnection.open(url, (reader, writer) => {
    const connection: MessageConnection = createMessageConnection(reader, writer, rpcLogger);
    setRpcConnection(connection);
    connection.onClose(() => {
      wsState.isConnected = false;
    });
    registerHandlers(connection);
    connection.listen();
  });

  wsState.isConnected = true;
  console.log('[WS] 连接成功，已发送扩展环境信息');
  sendExtensionEnvironment();
}

/** 使用持久化的配置建立连接 */
export async function connect(): Promise<void> {
  const port = await wsPortItem.getValue();
  const apiKey = await wsApiKeyItem.getValue();
  console.log('[WS] connect: 从存储读取配置', { port, apiKeyConfigured: !!apiKey });
  await connectWith(port, apiKey);
}

/** 断开当前连接 */
export function disconnect(): void {
  console.log('[WS] disconnect: 主动断开连接');
  getRpcConnection()?.dispose();
  setRpcConnection(null);
  wsConnection.close();
  wsState.isConnected = false;
}
