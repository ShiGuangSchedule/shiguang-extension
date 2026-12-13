import { AbstractMessageWriter, type Message } from 'vscode-jsonrpc/browser';

/** 将 JSON-RPC 消息序列化为 WebSocket 文本帧的写入器 */
export class WebSocketJsonWriter extends AbstractMessageWriter {
  constructor(private readonly ws: WebSocket) {
    super();
  }

  async write(msg: Message): Promise<void> {
    try {
      this.ws.send(JSON.stringify(msg));
    } catch (e) {
      this.fireError(e, msg, 1);
      throw e;
    }
  }

  end(): void {}
}
