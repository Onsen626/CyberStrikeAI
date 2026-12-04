# MCP 状态监控页头刷新对照（#10）

**保留原按钮。** 基线为 `d3ded482`。在源代码的临时副本中试用现有 Fluid `RefreshButton`，开发与临时静态包均复现两处可观察差异：启用减少动态效果后，原按钮等待图标持续旋转，候选保持静止；空闲和等待结束时，原按钮的无障碍名称包含图标名称 `refresh 刷新`，候选只读出 `刷新`。候选的改变符合减少动态效果的偏好，但本次只接受等效替换，未修改生产控件，也未覆盖 Fluid 的减少动态效果规则。

## 共同表现

| 项目 | 开发与临时静态包的观察 |
| --- | --- |
| 文字与尺寸 | 可见文字为“刷新”，按钮 76 × 32 像素，图标 16 × 16 像素，字号 14 像素、行高 20 像素。空闲、等待和结束后的尺寸一致。 |
| 焦点 | 键盘触发刷新后焦点留在按钮，等待期间可用 Tab 离开、Shift+Tab 返回。直接点击等待中的按钮位置不触发读取，并和原版一样移除焦点。 |
| 鼠标与键盘 | 空闲按 Enter、等待中按 Enter 或空格、结束后点击鼠标，每次各发出三个读取。等待中再次点击鼠标发出零次读取。 |
| 读取参数 | 列表 `GET /api/monitor?page=1&page_size=20`、统计 `GET /api/monitor/stats?top=12`、趋势 `GET /api/monitor/calls-timeline?range=7d`。未改回调。 |
| 动画 | 未启用减少动态效果时，都以 0.6 秒为周期旋转。启用该偏好时，原按钮仍旋转，候选停止。候选另用 `aria-busy=true` 表示等待，原按钮没有此标记。 |

## 复现

本用例只进入状态监控页头，使用虚构馆藏统计、空执行记录及受限测试账号。只允许拦截后的模拟 GET；未打开执行详情或管理入口，未触发调用、取消、重试、删除。页面完成加载后暂停浏览器时钟，等待用独立的列表回复控制，从手动读数中排除 5 秒和 20 秒定时读取。

在 `web/frontend` 运行：

```sh
npx --no-install playwright test mcp-monitor-header-refresh.spec.mjs --reporter=list
```

本次使用独立端口 5270。需要独立端口时，在临时测试配置中同时设置 Vite 端口、Playwright 的 `baseURL` 和共享拦截夹具的 `ORIGIN`。原版与候选均在桌面浅色（1440 像素，无减少动态效果偏好）和窄屏深色（390 像素，启用减少动态效果）验证，开发和静态包的每组对照各通过 2 项。

候选仅用于临时副本：在 `src/pages/mcp-monitor/index.jsx` 将页头的带 `IconRefresh` 的 Semi Button 改为下列控件，并保留 `reloadAll` 和等待条件。其余按钮原样保留。

```jsx
import { RefreshButton } from '../../components/fluid/RefreshButton';

<RefreshButton className="mcp-monitor-header-refresh"
    busy={list.loading || stats.loading} onClick={reloadAll}>
    {t('common.refresh', null, '刷新')}
</RefreshButton>
```

临时副本的局部尺寸样式：

```css
.mcp-monitor-header-refresh.cs-fluid-control {
    height: 32px;
    padding-inline: 12px;
    gap: 8px;
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
}
```

将两个版本分别构建到临时目录后，用 `vite preview` 提供静态文件，使用同一测试复验。测试记录可见文字、无障碍名称、尺寸、焦点、动画与每次激活的读取计数。用例通过表示所记录的共同表现和差异均得到复现。
