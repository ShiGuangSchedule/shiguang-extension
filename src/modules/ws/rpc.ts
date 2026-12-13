import type { MessageConnection } from 'vscode-jsonrpc/browser';

let rpcConnection: MessageConnection | null = null;

export function setRpcConnection(connection: MessageConnection | null): void {
  rpcConnection = connection;
}

export function getRpcConnection(): MessageConnection | null {
  return rpcConnection;
}
