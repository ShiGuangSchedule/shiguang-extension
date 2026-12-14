import { WebSocketJsonReader } from './reader';
import { WebSocketJsonWriter } from './writer';

function maskUrl(url: string): string {
  return url.replace(/([?&]apiKey=)[^&]*/, '$1***');
}

export class WsConnection {
  private ws: WebSocket | null = null;

  isOpen(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  open(
    url: string,
    onCreated: (reader: WebSocketJsonReader, writer: WebSocketJsonWriter) => void,
  ): Promise<void> {
    this.close();

    console.log('[WS] 开始建立连接:', maskUrl(url));

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      onCreated(new WebSocketJsonReader(ws), new WebSocketJsonWriter(ws));
      ws.onopen = () => {
        console.log('[WS] onopen: 连接已建立, readyState =', ws.readyState);
        resolve();
      };
      ws.onerror = (event) => {
        console.error('[WS] onerror: 连接出错', {
          url: maskUrl(url),
          readyState: ws.readyState,
          event,
        });
        reject(new Error('无法连接到服务器'));
      };
      ws.onclose = (event) => {
        console.log('[WS] onclose: 连接关闭', {
          code: event.code,
          reason: event.reason,
          wasClean: event.wasClean,
        });
      };
      this.ws = ws;
    });
  }

  close(): void {
    if (!this.ws) return;
    this.ws.onopen = null;
    this.ws.onerror = null;
    try {
      this.ws.close();
    } catch {}
    this.ws = null;
  }
}

export const wsConnection = new WsConnection();
