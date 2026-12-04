# 前端设计系统

主应用采用 React 19 与 Vite，正按 [ARCH-002](zh-CN/fork-architecture-review.html#arch-002) 将可覆盖的控件迁移到官方 Fluid 组件。仍有使用方的 Semi 组件保留现有主题与行为。

## 结构

- 页面：`web/frontend/src/pages/<页面 id>/index.jsx`，路由 `#/<页面 id>`。
- 共享组件：`web/frontend/src/components/ui.jsx`（PageHeader、SectionCard、DataTable、StatGrid、ErrorBanner、MarkdownView、JsonViewer、Drawer 等）。
- 外壳样式：`web/frontend/src/styles/app.css`，包含共享布局与控件样式，并引入同目录的主题配色文件 palette.css。
- 构建产物：`web/static/app/`，由 Go 直接提供。

## 颜色与主题

main 的颜色定义见 web/frontend/src/styles/palette.css。品牌、焦点、选中背景和阴影分别设置。具体色值、控件示例及源码链接见[组件替换与配色现状](zh-CN/fork-architecture-review.html#components)。

ThemeProvider 从本地存储读取 cyberstrike-theme（system/light/dark），并同步设置 html 的 data-theme 和 body 的 theme-mode 属性。

## 组件约定

- 列表页按调用位置使用 FluidDataTable 或 `DataTable` + `useResource`，统一 loading / 空态 / 错误态（`ErrorBanner`）。
- 指标卡用 `StatGrid`/`StatCard`；详情抽屉有 FluidDrawer 和 `Drawer`（封装 Semi `SideSheet`）。
- 危险操作用 `confirmAction`；反馈用 `toastSuccess`/`toastError`。
- Markdown 统一走 `MarkdownView`（marked + DOMPurify），不要自行插入 HTML。

## 校验

```sh
npm ci --prefix web/frontend
npm run --prefix web/frontend build
go test ./internal/app -run TestSPA -count=1
```

`internal/app/spa_test.go` 会检查 `web/static/app/index.html` 引用的哈希资源是否存在，
防止构建产物缺失或未提交。页面开发契约见 `web/frontend/CONTRACT.md`。

## 字体资源（#5）

界面英文与数字使用 Inter Variable，技术文本使用 Geist Mono，中文沿用系统字体。Latin 可变字体采用 Fontsource 的 `@fontsource-variable/inter@5.3.0` 和 `@fontsource-variable/geist-mono@5.3.0` 原始 WOFF2。两份 OFL-1.1 许可随部署包的 `licenses/` 目录发布。Vite 为字体生成带内容哈希的 URL，无需运行时下载。
