import { AbstractMessageReader, type DataCallback } from 'vscode-jsonrpc/browser';

/** 将 WebSocket 文本帧解析为 JSON-RPC 消息的读取器 */
export class WebSocketJsonReader extends AbstractMessageReader {
  constructor(private readonly ws: WebSocket) {
    super();
  }

  listen(callback: DataCallback) {
    this.ws.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      try {
        callback(JSON.parse(event.data));
      } catch (e) {
        this.fireError(e as Error);
      }
    };
    this.ws.onerror = (event) => this.fireError(new Error('WebSocket error'));
    this.ws.onclose = () => this.fireClose();
    return { dispose: () => this.dispose() };
  }

  dispose() {
    this.ws.onmessage = null;
    this.ws.onerror = null;
    this.ws.onclose = null;
    super.dispose();
  }
}
