import { WebSocketJsonReader } from './reader';
import { WebSocketJsonWriter } from './writer';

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

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      onCreated(new WebSocketJsonReader(ws), new WebSocketJsonWriter(ws));
      ws.onopen = () => resolve();
      ws.onerror = () => reject(new Error('无法连接到服务器'));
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
