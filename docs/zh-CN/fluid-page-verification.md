# #10｜31 页验证记录与保留项

[控件源码清单](fluid-controls-inventory.md#页面清单)按页面列出控件和文件。下表记录已有的浏览器证据，以及需要继续处理或单独核对的控件。所有本地浏览器证据均来自模拟数据。只打开页面的用例不计入交互验收；四页的人工验收和统一远端 CI 另见[环 2 核查记录](fluid-status-text-review.md)。

| 页面 | 进度 | 证据 | 保留项或待核对范围 |
| --- | --- | --- | --- |
| `dashboard` | 部分已验证 | [指标卡及键盘跳转](../../web/frontend/tests/fluid-overview-records.spec.mjs)、[最近项目列表](../../web/frontend/tests/dashboard-recent-projects.md)、[调用排行及风险进度条](../../web/frontend/tests/dashboard-top-tools.md)、[近期记录](../../web/frontend/tests/dashboard-recent-records.md)、[能力与运行态](../../web/frontend/tests/dashboard-capability.md)、[共用状态](../../web/frontend/tests/shared-status.spec.mjs) | 页面专用筛选和图表仍逐项核对。能力列表保留八个导航地址、顺序和焦点。 |
| `chat` | 部分已验证 | [空白提交提示和草稿换行](../../web/frontend/tests/ui.spec.mjs)；共用页面外壳 | 保留输入编辑、阅读位置、规划与审批操作；人工验收待填写。 |
| `deep-assessments` | 仅核对公共外壳 | 继承主题、页面标题及公共卡片 | 测评表单、图表和任务操作未取得等效替换证据。 |
| `hitl` | 部分已验证 | [审批日志的只读决策标签](../../web/frontend/tests/hitl-log-decision-badges.md)、[审批日志搜索](../../web/frontend/tests/hitl-log-search.md)、[审批日志分页与选择对照](../../web/frontend/tests/hitl-log-table.md)、[详情抽屉对照](../../web/frontend/tests/hitl-log-detail.md) | Fluid 表格保留原记录位置。详情使用 FluidDrawer，保留关闭时的遮罩和自然 Tab 顺序，支持减少动态效果。审批与管理操作保持原样。 |
| `tool-guard` | 仅核对公共外壳 | 继承主题、公共卡片及错误提示 | 规则编辑与测试界面保持原状。 |
| `projects` | 部分已验证 | [普通目录筛选](../../web/frontend/tests/project-list-library.spec.mjs)、[资料表单](../../web/frontend/tests/project-list-form-a11y.spec.mjs)、[详情概要](../../web/frontend/tests/project-summary-display.spec.mjs)、[详情刷新](../../web/frontend/tests/project-detail-refresh.md)、[详情页签](../../web/frontend/tests/project-detail-tabs.md)、[设置名称和说明](../../web/frontend/tests/project-settings-text.spec.mjs)、[设置状态与分隔线](../../web/frontend/tests/project-settings-status.md)、[对话列表文字与表格刷新](../../web/frontend/tests/project-conversation-display.spec.mjs) | 项目详情仍有旧控件；保留工作流程及对话相关操作。 |
| `asset-overview` | 部分已验证 | [统计周期](../../web/frontend/tests/asset-overview-period.spec.mjs)、[进度条](../../web/frontend/tests/asset-overview-progress.spec.mjs)、[提示及空数据](../../web/frontend/tests/asset-overview-feedback.spec.mjs)、[只读文字](../../web/frontend/tests/asset-overview-text.spec.mjs) | 信息收集入口和页面原有工具栏排列保持原状。 |
| `asset-library` | 部分已验证 | [筛选](../../web/frontend/tests/fluid-asset-filters.spec.mjs)、[分类](../../web/frontend/tests/asset-editor-classification.spec.mjs)、[详情](../../web/frontend/tests/asset-detail-readonly.spec.mjs)、[详情分隔线和关闭](../../web/frontend/tests/asset-detail-footer.spec.mjs) | 运行环境及标签保留有已记录差异的旧控件；其他表单、文件选择和操作继续分别核对。 |
| `info-collect` | 仅核对公共外壳 | 继承主题、页面标题及公共提示 | 搜索、查询、结果操作保持原样。 |
| `vulnerabilities` | 部分已验证 | [表格与权限](../../web/frontend/tests/fluid-record-tables.spec.mjs)、[状态文字](../../web/frontend/tests/shared-status.spec.mjs) | 操作权限下的嵌套抽屉及操作控件保持原状；只读覆盖范围见源码清单。 |
| `tasks` | 部分已验证 | [只读队列表格、分页与筛选](../../web/frontend/tests/task-queue-table.spec.mjs)、[执行中任务只读表格](../../web/frontend/tests/live-tasks-table.spec.mjs)、[页签切换](../../web/frontend/tests/task-tabs.spec.mjs) | 共用 Fluid 页签，保留键盘选择、浏览器返回、筛选及分页。两张表保留记录区间、窄屏滚动与原有请求。执行中任务每 6 秒读取一次，刷新成功后回到首页，恢复每页 10 条。批量录入及运行控制保持原样。 |
| `workflows` | 部分已验证 | [普通目录表格](../../web/frontend/tests/workflow-catalog-table.md)、[待审批运行列表](../../web/frontend/tests/workflow-run-list.spec.mjs)、[页签切换](../../web/frontend/tests/workflow-tabs.md)、[工作流详情和节点表格](../../web/frontend/tests/workflow-detail-drawer.md)、[运行详情和回放](../../web/frontend/tests/workflow-run-detail.md) | 两个列表保留原有分页。工作流详情和运行详情共用抽屉；前者保留节点和连线，后者保留节点记录、回放、滚动和只读限制。结构、四个独立入口及审批操作保持原样。 |
| `webshell` | 仅核对公共外壳 | 继承主题、页面标题及只读 JSON 展示 | 连接、文件、终端和执行控件保持原状。 |
| `c2-listeners` | 仅核对公共外壳 | 继承主题、公共卡片和提示 | 监听配置、切换状态与执行入口保持原状。 |
| `c2-sessions` | 仅核对公共外壳 | 继承主题、公共卡片及只读键值 | 会话命令、文件、任务页签及操作控件保持原状。 |
| `c2-tasks` | 仅核对公共外壳 | 继承主题、公共卡片和反馈 | 任务筛选、参数和操作控件保持原状。 |
| `c2-payloads` | 仅核对公共外壳 | 继承主题、页面标题和反馈 | 载荷参数、模板和生成入口保持原状。 |
| `c2-events` | 仅核对公共外壳 | 继承主题、公共卡片和只读键值 | 事件页专用筛选和抽屉未取得等效验证证据。 |
| `c2-profiles` | 仅核对公共外壳 | 继承主题、公共卡片和反馈 | 配置表单与操作控件保持原状。 |
| `chat-files` | 已验证普通控件 | [筛选](../../web/frontend/tests/chat-files-filters.spec.mjs)、[文件名及预览](../../web/frontend/tests/chat-files-preview-name.spec.mjs)、[页头按钮](../../web/frontend/tests/chat-files-header-buttons.spec.mjs)、[文件夹导航](../../web/frontend/tests/chat-files-row-navigation.spec.mjs)、[新建文件夹草稿](../../web/frontend/tests/chat-files-folder-field.spec.mjs) | 文件输入保留原生；未执行真实上传、下载或新建文件夹。 |
| `mcp-monitor` | 部分已验证 | [页头刷新对照](../../web/frontend/tests/mcp-monitor-header-refresh.md)、[记录筛选对照](../../web/frontend/tests/mcp-monitor-record-filters.md)、[列表状态标签](../../web/frontend/tests/mcp-monitor-list-badges.md)、[排行拦截标签](../../web/frontend/tests/mcp-monitor-rank-display.md)、[详情抽屉对照](../../web/frontend/tests/mcp-monitor-detail.md)、[记录表格对照](../../web/frontend/tests/mcp-monitor-table.md) | 记录表格保留跨页选择、服务端分页和窄屏横向滚动。详情保留尺寸、焦点、失败后重试与权限。状态选择器和两处刷新按钮保持原样。 |
| `mcp-management` | 仅核对公共外壳 | 继承主题、公共卡片和反馈 | 接入启停、工具表格及权限操作保持原状。 |
| `knowledge-retrieval-logs` | 已验证普通控件 | [筛选与行操作](../../web/frontend/tests/retrieval-history-controls.spec.mjs)、[详情、截断提示和刷新键盘操作](../../web/frontend/tests/retrieval-history-display.spec.mjs) | 自动检查包含等待期间按键刷新、鼠标防止重复点击及取消后焦点恢复；两种主题的人工验收待填写。 |
| `knowledge-management` | 部分已验证 | [目录筛选](../../web/frontend/tests/knowledge-catalog-filters.spec.mjs)、[目录刷新](../../web/frontend/tests/knowledge-catalog-refresh.spec.mjs)、[正文及自适应高度](../../web/frontend/tests/knowledge-entry-body.spec.mjs) | 目录刷新保留等待时再次读取与键盘焦点；检索测试和索引操作保持原样。 |
| `skills-monitor` | 部分已验证 | [统计表排序、分页](../../web/frontend/tests/fluid-remaining-tables.spec.mjs)、[名称、计数及空值](../../web/frontend/tests/skill-stats-text.spec.mjs)、[页头刷新](../../web/frontend/tests/skill-stats-refresh.md) | 清空统计的操作和原有工具栏排列保持原状。 |
| `skills-management` | 部分已验证 | [资料表单](../../web/frontend/tests/fluid-skills.spec.mjs)、[只读目录与删除确认](../../web/frontend/tests/skill-document-row-actions.spec.mjs)、[页头刷新](../../web/frontend/tests/fluid-button.spec.mjs) | 刷新等待期间可使用回车和空格，鼠标重复点击不会再读取。保留原字段校验绑定；两种主题的人工验收待填写。 |
| `agents-management` | 部分已验证 | [目录搜索](../../web/frontend/tests/agent-catalog-search.spec.mjs)、[只读详情抽屉](../../web/frontend/tests/agent-catalog-detail.spec.mjs)、[目录表格及分页](../../web/frontend/tests/agent-catalog-table.spec.mjs)、[页头刷新](../../web/frontend/tests/agent-catalog-refresh.md)、[目录标签和说明](../../web/frontend/tests/agent-catalog-display.spec.mjs) | Fluid 表格保留记录区间、空结果、窄屏滚动和键盘顺序。刷新保留等待期操作，目录说明使用共享截断提示；编辑器仍待核对。 |
| `roles-management` | 部分已验证 | [角色搜索、标签、说明与表格对照](../../web/frontend/tests/roles-catalog-display.md)、[共享截断提示](../../web/frontend/tests/overflow-text-tooltip.spec.mjs)、[页头刷新](../../web/frontend/tests/roles-catalog-refresh.md) | 表格保留每页 20 条、记录区间和窄屏滚动。刷新保留等待中的键盘操作和焦点；表单仍待核对。 |
| `platform-rbac` | 部分已验证 | [列表页签](../../web/frontend/tests/rbac-list-tabs.spec.mjs)、[抽屉](../../web/frontend/tests/rbac-drawer-display/README.md)、[账户资料](../../web/frontend/tests/rbac-user-text.spec.mjs) | 只覆盖列表、普通字段和取消等路径；角色分配、密码和授权表单中仍有旧控件。 |
| `settings` | 部分已验证 | [页签](../../web/frontend/tests/settings-tab-navigation.spec.mjs)、[外观](../../web/frontend/tests/fluid-appearance.spec.mjs)、[审计提示](../../web/frontend/tests/audit-disabled-notice.spec.mjs)、[安装状态](../../web/frontend/tests/update-status-badges.spec.mjs)、[更新任务时间线](../../web/frontend/tests/update-history.spec.mjs) | 更新任务与工作流共用时间线，保留窄屏键盘滚动。审计日期保留原组件；设置中的操作和专用表单仍需逐项核对，人工验收待填写。 |
| `api-docs` | 部分已验证 | [只读目录](../../web/frontend/tests/api-docs-catalog.spec.mjs)、[只读详情标签页](../../web/frontend/tests/api-readonly-tabs.spec.mjs)、[分隔线](../../web/frontend/tests/api-docs-section-divider.spec.mjs) | 在线调试表单和请求执行保持原样。 |
