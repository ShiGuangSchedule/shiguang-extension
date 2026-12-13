# shiguang-extension

拾光项目的浏览器扩展，基于 [WXT](https://wxt.dev/) 开发。用于在浏览器中运行教务适配脚本、解析课表数据，并将结果导出为本地 JSON 文件或推送至拾光桌面应用；同时为开发者提供无需桌面应用即可调试教务适配的环境。

## 功能

- **适配脚本执行**：通过 `userScripts` 在页面主世界注入并运行适配代码，向脚本提供弹窗、输入框、单选、Toast、课表/时间槽保存等桥接 API（`window.shiguangBridge`）。
- **双导出通道**：解析完成后可导出本地 JSON 文件，或经 WebSocket 推送至桌面应用导入。
- **桌面端桥接**：默认连接 `localhost:59508`，基于 Protobuf 协议收发适配脚本、课表结果、日志与环境信息，支持 API Key 鉴权。
- **开发者模式**：可从本地适配器仓库加载脚本快速调试；支持 Chrome 与 Firefox 双端构建。

## 快速开始

```bash
npm install
npm run dev            # Chrome 开发模式（自动执行 codegen）
npm run dev:firefox    # Firefox 开发模式
npm run build          # 生产构建（另有 build:firefox / zip / zip:firefox）
npm run compile        # 类型检查
```

## 技术栈

WXT · Vue 3 · Varlet UI · TypeScript · Protobuf (buf) · Vite · js-yaml

## 目录结构

```
src/entrypoints/   background、content、sidepanel 入口
src/components/    BridgeUI 弹窗桥接、连接卡片、仓库选择器等 UI
src/modules/       ws 通信、storage 配置、adapter-export 导出、execution 注入、session 会话
src/gen/           由 proto 自动生成的代码
proto/             与桌面端的桥接协议定义
```

## 说明

- Chrome 需 135+（使用 `userScripts` API 与 sidePanel）；Firefox 需 153+。
- `src/gen/` 由 `npm run codegen` 根据 `proto/browser_extension_bridge.proto` 生成，请勿手动修改。

项目正在开发中，欢迎关注后续进展。
