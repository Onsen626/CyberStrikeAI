# #10｜31 页验证记录与保留项

以 #4 页面表与 5d71b0f5 的 [PAGES 注册表](../../web/frontend/src/pages/registry.js) 逐项核对：规格 31 个、已注册 29 个，当前注册表没有规格以外的入口。`tool-guard` 的旧地址由 [App.jsx](../../web/frontend/src/App.jsx) 重定向至系统设置的同名分区，公共监控页面 `mcp-monitor` 已在 #18 撤回；此前的验收记录保留原文。

按下表已有证据统计：2 页已验证所列普通控件，18 页有部分控件验证，9 页仅核对公共外壳。运行环境选择及资产标签输入有已记录的键盘或录入差异，保留原组件；其余尚无等效验证的控件仍待核对。此统计不代表 #10 全量验收通过。

[控件源码清单](fluid-controls-inventory.md#页面清单)按页面列出控件和文件。下表记录已有的浏览器证据，以及需要继续处理或单独核对的控件。所有本地浏览器证据均来自模拟数据。只打开页面的用例不计入交互验收；四页的人工验收和统一远端 CI 另见[环 2 核查记录](fluid-status-text-review.md)。

[按原规格 31 个入口查看四项验收结论与剩余事项](#issue10-criteria)。

### #7 技能管理表单验收依据

- [页面源码](../../web/frontend/src/pages/skills-management/index.jsx)使用 Fluid 抽屉、输入框、正文编辑框和按钮。[字段绑定](../../web/frontend/src/components/fluid/forms/TextFields.jsx)由 Semi `Form` 管理草稿及校验，Fluid 渲染字段名称、输入控件及错误文字。成功和失败反馈由[共享 FluidToast](../../web/frontend/src/components/fluid/FluidToast.jsx)显示。
- [四项页面用例](../../web/frontend/tests/fluid-skills.spec.mjs)覆盖字段名称及键盘操作、无效输入不提交、取消不提交、失败时保留草稿、保存等待时禁用按钮、成功后关闭和只读账户限制。新建用例有一次模拟失败和一次模拟重试，各发送一次请求；编辑普通资料的保存用例核对一次模拟请求。测试按控件角色和名称定位。
- [PR #29 远端浏览器第 4 组](https://github.com/Onsen626/CyberStrikeAI/actions/runs/47344721378/job/145081310083)在提交 `1e970cea` 上通过上述四项。使用模拟接口，不执行技能。浅色和深色人工验收另见 [#13](https://github.com/Onsen626/CyberStrikeAI/issues/13)。

阅读方法：第三栏列出可复查的行为证据；第四栏说明已覆盖的范围，并记录其余需要实现或对照的控件。第五栏仅列出候选与原控件的具体行为差异。空栏表示尚无已确认的差异。仅核对外壳的页面，内部控件等效性仍待验证；本批不操作执行类入口。

| 页面 | 进度 | 已有验证依据 | 已覆盖的细节、待迁移或待对照的控件 | 已有对照证明的保留项 |
| --- | --- | --- | --- | --- |
| `dashboard` | 部分已验证 | [指标卡及键盘跳转](../../web/frontend/tests/fluid-overview-records.spec.mjs)、[最近项目列表](../../web/frontend/tests/dashboard-recent-projects.md)、[调用排行及风险进度条](../../web/frontend/tests/dashboard-top-tools.md)、[近期记录](../../web/frontend/tests/dashboard-recent-records.md)、[能力与运行态](../../web/frontend/tests/dashboard-capability.md)、[共用状态](../../web/frontend/tests/shared-status.spec.mjs)、[摘要卡加载](../../web/frontend/tests/dashboard-summary-loading.md) | 最近项目和摘要卡加载已[复验](#public-display)。页面专用筛选和图表仍逐项核对。能力列表保留八个导航地址、顺序和焦点。 [状态筛选和数据缺失提示](#public-display-gaps)已复验。 | — |
| `chat` | 部分已验证 | [空白提交提示和草稿换行](../../web/frontend/tests/ui.spec.mjs)、[计划进度与草稿](../../web/frontend/tests/read-only-progress-surfaces.md)、[加载提示对照](../../web/frontend/tests/readonly-inline-loading.md)、[删除确认弹窗](../../web/frontend/tests/record-confirmation-migration.md)、[行内删除确认](../../web/frontend/tests/chat-row-confirmation.md)、[选择与紧凑分页](../../web/frontend/tests/chat-sidebar-selection-pager.md)、[分组列表与加载状态](../../web/frontend/tests/chat-history-list.md)、[标题和空状态](../../web/frontend/tests/chat-history-list.spec.mjs)、[历史搜索与项目筛选](../../web/frontend/tests/chat-sidebar-filters.md)、[侧栏刷新](../../web/frontend/tests/chat-sidebar-refresh.spec.mjs)、[重命名表单](../../web/frontend/tests/chat-sidebar-rename.spec.mjs)、[重命名与置顶按钮](../../web/frontend/tests/chat-sidebar-row-actions.spec.mjs)、[新建与批量管理](../../web/frontend/tests/chat-sidebar-toolbar.spec.mjs)、[手机会话抽屉](../../web/frontend/tests/chat-history-drawer.spec.mjs) | 保留输入编辑、阅读位置、规划与审批操作；人工验收待填写。 由 #19 处理；本批不修改页面。 | — |
| `deep-assessments` | 部分已验证 | 继承主题、页面标题及公共卡片；[列表与验收覆盖进度](../../web/frontend/tests/read-only-progress-surfaces.md) | 测评表单、图表和任务操作未取得等效替换证据。  | — |
| `hitl` | 部分已验证 | [审批日志的只读决策标签](../../web/frontend/tests/hitl-log-decision-badges.md)、[审批日志搜索](../../web/frontend/tests/hitl-log-search.md)、[审批日志分页与选择对照](../../web/frontend/tests/hitl-log-table.md)、[详情抽屉对照](../../web/frontend/tests/hitl-log-detail.md)、[加载提示对照](../../web/frontend/tests/readonly-inline-loading.md) | Fluid 表格保留原记录位置。详情使用 FluidDrawer，保留关闭时的遮罩和自然 Tab 顺序，支持减少动态效果。审批与管理操作保持原样。 顶栏审批由 #28 处理；日志的已有验证只覆盖上列位置。 | — |
| `projects` | 部分已验证 | [普通目录筛选](../../web/frontend/tests/project-list-library.spec.mjs)、[资料表单](../../web/frontend/tests/project-list-form-a11y.spec.mjs)、[详情概要](../../web/frontend/tests/project-summary-display.spec.mjs)、[详情刷新](../../web/frontend/tests/project-detail-refresh.md)、[详情页签](../../web/frontend/tests/project-detail-tabs.md)、[设置名称和说明](../../web/frontend/tests/project-settings-text.spec.mjs)、[设置状态与分隔线](../../web/frontend/tests/project-settings-status.md)、[对话列表文字与表格刷新](../../web/frontend/tests/project-conversation-display.spec.mjs)、[事实行内确认](../../web/frontend/tests/project-fact-confirmation.md)、[选择与紧凑分页](../../web/frontend/tests/chat-sidebar-selection-pager.md) | 目录、分页和详情概要已[复验](#public-display)；[记录空态](#public-display-gaps)已区分等待、失败和空列表。项目详情仍有旧控件；保留工作流程及对话相关操作。 [已有记录的编辑草稿](#record-role-drafts)已验证，未扩大到工作流或关联操作。 | — |
| `asset-overview` | 部分已验证 | [统计周期](../../web/frontend/tests/asset-overview-period.spec.mjs)、[进度条](../../web/frontend/tests/asset-overview-progress.spec.mjs)、[提示及空数据](../../web/frontend/tests/asset-overview-feedback.spec.mjs)、[只读文字](../../web/frontend/tests/asset-overview-text.spec.mjs) | 信息收集入口和页面原有工具栏排列保持原状。 [长文字提示](#asset-preview-skill-cancel)已验证悬停、键盘聚焦及 Escape 关闭；导航不变。 | — |
| `asset-library` | 部分已验证 | [筛选](../../web/frontend/tests/fluid-asset-filters.spec.mjs)、[分类](../../web/frontend/tests/asset-editor-classification.spec.mjs)、[详情](../../web/frontend/tests/asset-detail-readonly.spec.mjs)、[详情分隔线和关闭](../../web/frontend/tests/asset-detail-footer.spec.mjs) | 运行环境及标签保留有已记录差异的旧控件；其他表单及操作继续分别核对。 [本地文件选择、预览与取消](#asset-preview-skill-cancel)已验证。 | 环境选择：清空后再次打开时的首次方向键不同；标签输入：同名项、分隔和失焦录入不同。见[环境选择](../../web/frontend/tests/asset-editor-environment-keyboard.md)、[标签输入](../../web/frontend/tests/asset-editor-tags.md)。 |
| `info-collect` | 仅核对公共外壳 | 继承主题、页面标题及公共提示 | 搜索、查询、结果操作保持原样。  | — |
| `vulnerabilities` | 部分已验证 | [表格与权限](../../web/frontend/tests/fluid-record-tables.spec.mjs)、[状态文字](../../web/frontend/tests/shared-status.spec.mjs) | 操作权限下的嵌套抽屉及操作控件保持原状；只读覆盖范围见源码清单。  | — |
| `tasks` | 部分已验证 | [只读队列表格、分页与筛选](../../web/frontend/tests/task-queue-table.spec.mjs)、[批量任务进度](../../web/frontend/tests/task-queue-progress.md)、[执行中任务只读表格](../../web/frontend/tests/live-tasks-table.spec.mjs)、[页签切换](../../web/frontend/tests/task-tabs.spec.mjs) | 共用 Fluid 页签，保留键盘选择、浏览器返回、筛选及分页。两张表保留记录区间、窄屏滚动与原有请求。执行中任务每 6 秒读取一次，刷新成功后回到首页，恢复每页 10 条。批量录入及运行控制保持原样。  | — |
| `workflows` | 部分已验证 | [普通目录表格](../../web/frontend/tests/workflow-catalog-table.md)、[待审批运行列表](../../web/frontend/tests/workflow-run-list.spec.mjs)、[页签切换](../../web/frontend/tests/workflow-tabs.md)、[工作流详情和节点表格](../../web/frontend/tests/workflow-detail-drawer.md)、[运行详情和回放](../../web/frontend/tests/workflow-run-detail.md) | 两个列表保留原有分页。工作流详情和运行详情共用抽屉；前者保留节点和连线，后者保留节点记录、回放、滚动和只读限制。结构、四个独立入口及审批操作保持原样。  | — |
| `webshell` | 仅核对公共外壳 | 继承主题、页面标题及只读 JSON 展示 | 连接、文件、终端和执行控件保持原状。  | — |
| `c2-listeners` | 仅核对公共外壳 | 继承主题、公共卡片和提示 | 监听配置、切换状态与执行入口保持原状。  | — |
| `c2-sessions` | 仅核对公共外壳 | 继承主题、公共卡片及只读键值 | 会话命令、文件、任务页签及操作控件保持原状。  | — |
| `c2-tasks` | 仅核对公共外壳 | 继承主题、公共卡片和反馈 | 任务筛选、参数和操作控件保持原状。  | — |
| `c2-payloads` | 仅核对公共外壳 | 继承主题、页面标题和反馈 | 载荷参数、模板和生成入口保持原状。  | — |
| `c2-events` | 仅核对公共外壳 | 继承主题、公共卡片和只读键值 | 事件页专用筛选和抽屉未取得等效验证证据。  | — |
| `c2-profiles` | 仅核对公共外壳 | 继承主题、公共卡片和反馈 | 配置表单与操作控件保持原状。  | — |
| `chat-files` | 已验证普通控件 | [筛选](../../web/frontend/tests/chat-files-filters.spec.mjs)、[文件名及预览](../../web/frontend/tests/chat-files-preview-name.spec.mjs)、[页头按钮](../../web/frontend/tests/chat-files-header-buttons.spec.mjs)、[文件夹导航](../../web/frontend/tests/chat-files-row-navigation.spec.mjs)、[新建文件夹草稿](../../web/frontend/tests/chat-files-folder-field.spec.mjs) | 文件输入保留原生；未执行真实上传、下载或新建文件夹。  | — |
| `mcp-management` | 仅核对公共外壳 | 继承主题、公共卡片和反馈 | 接入启停、工具表格及权限操作保持原状。  | — |
| `knowledge-retrieval-logs` | 已验证普通控件 | [筛选与行操作](../../web/frontend/tests/retrieval-history-controls.spec.mjs)、[详情、截断提示和刷新键盘操作](../../web/frontend/tests/retrieval-history-display.spec.mjs) | 自动检查包含等待期间按键刷新、鼠标防止重复点击及取消后焦点恢复；两种主题的人工验收待填写。  | — |
| `knowledge-management` | 部分已验证 | [目录筛选](../../web/frontend/tests/knowledge-catalog-filters.spec.mjs)、[目录刷新](../../web/frontend/tests/knowledge-catalog-refresh.spec.mjs)、[正文及自适应高度](../../web/frontend/tests/knowledge-entry-body.spec.mjs) | [检索表单](../../web/frontend/tests/knowledge-search-form.spec.mjs)已验证入口、键盘焦点、空值校验和模拟提交。表单校验沿用 Semi；两个索引按钮已换用 Fluid；[键盘、权限和模拟参数](../../web/frontend/tests/knowledge-catalog-index-buttons.spec.mjs)与[目录详情、检索结果列表](../../web/frontend/tests/knowledge-readonly-records.spec.mjs)均有独立用例。页面直接保留 Semi Form 管理字段，Space 排列工具栏；这两处属于表单状态和布局依赖。  | — |
| `skills-monitor` | 部分已验证 | [统计表排序、分页](../../web/frontend/tests/fluid-remaining-tables.spec.mjs)、[名称、计数及空值](../../web/frontend/tests/skill-stats-text.spec.mjs)、[页头刷新](../../web/frontend/tests/skill-stats-refresh.md) | 清空统计的操作和原有工具栏排列保持原状。 [模拟权限与取消用例](#asset-preview-skill-cancel)覆盖行内及页头按钮的显隐、取消与焦点返回。 | — |
| `skills-management` | 部分已验证 | [资料表单](../../web/frontend/tests/fluid-skills.spec.mjs)、[只读目录与删除确认](../../web/frontend/tests/skill-document-row-actions.spec.mjs)、[页头刷新](../../web/frontend/tests/fluid-button.spec.mjs) | 刷新等待期间可使用回车和空格，鼠标重复点击不会再读取。保留原字段校验绑定；两种主题的人工验收待填写。  | — |
| `agents-management` | 部分已验证 | [目录搜索](../../web/frontend/tests/agent-catalog-search.spec.mjs)、[只读详情抽屉](../../web/frontend/tests/agent-catalog-detail.spec.mjs)、[目录表格及分页](../../web/frontend/tests/agent-catalog-table.spec.mjs)、[页头刷新](../../web/frontend/tests/agent-catalog-refresh.md)、[目录标签和说明](../../web/frontend/tests/agent-catalog-display.spec.mjs) | Fluid 表格保留记录区间、空结果、窄屏滚动和键盘顺序。刷新保留等待期操作，目录说明使用共享截断提示；[编辑入口、名称和说明字段](#editor-filter-menus)已验证。编辑器中执行配置不在本批范围。 | — |
| `roles-management` | 部分已验证 | [角色搜索、标签、说明与表格对照](../../web/frontend/tests/roles-catalog-display.md)、[共享截断提示](../../web/frontend/tests/overflow-text-tooltip.spec.mjs)、[页头刷新](../../web/frontend/tests/roles-catalog-refresh.md)、[删除确认弹窗](../../web/frontend/tests/record-confirmation-migration.md) | 表格保留每页 20 条、记录区间和窄屏滚动。刷新保留等待中的键盘操作和焦点；表单仍待核对。 [抽屉跨页选择](#record-role-drafts)已验证，翻到首末页时保留键盘焦点。[筛选、跨页勾选和取消](#editor-filter-menus)已验证。其他选择器弹层仍待单独核对。 | — |
| `platform-rbac` | 部分已验证 | [列表页签](../../web/frontend/tests/rbac-list-tabs.spec.mjs)、[抽屉](../../web/frontend/tests/rbac-drawer-display/README.md)、[账户资料](../../web/frontend/tests/rbac-user-text.spec.mjs) | 只覆盖列表、普通字段和取消等路径；角色分配、密码和授权表单中仍有旧控件。 [三个抽屉的五个菜单](#editor-filter-menus)已有页面级焦点证据；角色分配与凭据操作本批保持原状。 | — |
| `settings` | 部分已验证 | [设置目录、五个旧地址及浅深色布局](../../web/frontend/tests/settings-directory.spec.mjs)、[键盘切换与草稿](../../web/frontend/tests/settings-tab-navigation.spec.mjs)、[权限入口及目录滚动](../../web/frontend/tests/settings-access-link.spec.mjs) | 配置操作及专用表单仍需逐项核对，人工验收待填写。外观、审计和更新已移出正式目录；[旧外观](../../web/frontend/tests/fluid-appearance.spec.mjs)、[旧审计提示](../../web/frontend/tests/audit-disabled-notice.spec.mjs)及[旧更新时间线](../../web/frontend/tests/update-history.spec.mjs)的夹具测试只覆盖保留的组件。 | [审计日期双字段对照](../../web/frontend/tests/audit-dates/README.md)：清除入口及提交参数有差异，原组件保留在独立测试中。 |
| `api-docs` | 部分已验证 | [只读目录](../../web/frontend/tests/api-docs-catalog.spec.mjs)、[只读详情标签页](../../web/frontend/tests/api-readonly-tabs.spec.mjs)、[分隔线](../../web/frontend/tests/api-docs-section-divider.spec.mjs) | [本批复验](#public-display)覆盖当前目录项、加载、失败和键盘重新读取。目录项保留原生按钮，加载提示复用 LoadingStatus。在线调试表单和请求执行保持原样。  | — |

### 知识检索表单：本次对照（基线 5d71b0f5）

测试入口为知识管理页的「检索测试」。使用只有读取权限的模拟账户，桌面宽度 1440、手机宽度 390。修改前两项原行为用例通过：空值显示校验提示，填写书目后按回车仅向模拟检索接口提交一次，关闭后焦点返回入口。入口尺寸为 80 × 32，提交按钮为 52 × 32，距表单顶部 80 像素。

| 环境 | 命令（在 web/frontend 执行） | 结果 |
| --- | --- | --- |
| 修改前，新增键盘焦点检查 | `npx playwright test knowledge-search-form.spec.mjs --reporter=list` | 2 项失败。Shift+Tab 回到输入框后，outline-offset 为 0px，期望共享输入框的 2px。 |
| 修改后，开发服务 | `npx playwright test 'knowledge-.*\.spec\.mjs' --workers=2 --reporter=list` | 22 项通过，含原行为、焦点、按钮大小和模拟检索参数。 |
| 修改后，生产静态包 | `npm run build -- --outDir "$TEMP_ROOT/static/app"`；以本地静态服务提供此目录及仓库随附的图片、国际化文件；同组测试使用静态服务配置和 `--grep-invert 'an unpaged Fluid table' --workers=1` | 21 项实际页面测试通过。另 1 项直接导入开发专用 JSX 表格夹具，在开发服务验证通过；生产包不包含该测试文件。 |

生产文件输出到独立临时目录。集成提交仍需统一构建仓库内的静态资源。以上结果限于本地模拟测试，不包含全站 CI 或人工验收。

### 知识目录普通按钮、只读详情和检索结果（基线 fd4ca022）

| 验证对象 | 同一组测试的修改前结果 | 修改后结果 |
| --- | --- | --- |
| 构建索引、全量重建 | `npx playwright test knowledge-catalog-index-buttons.spec.mjs --reporter=list`：1 项失败、2 项通过。浅色主题旧按钮文字为 rgb(124, 58, 237)，同页普通次要按钮为 rgb(24, 23, 27)。深色和只读权限用例通过。 | 同一命令 3 项通过。两按钮均为 80 × 32；保留原键盘顺序、读写权限与两种模拟请求参数。 |
| 只读目录、详情与结果列表 | `npx playwright test knowledge-readonly-records.spec.mjs --reporter=list`：详情 2 项通过，无需修改。两种视口的检索结果均已显示文字，但可访问列表项为 0，期望 2。 | 同一命令 4 项通过。只读详情保留文件路径、空值、正文提示与关闭后的焦点，不新增读取。检索结果可按顺序阅读，原字号、颜色、零分、缺失分数、空结果与检索参数保持。 |

知识管理全组用例：开发环境 29 项通过；生产静态包 28 项页面测试通过。命令与下文相同，使用本批代码构建。差额为只在开发环境运行的 JSX 表格夹具。所有接口均由浏览器模拟，未实际构建索引。全站验收仍见逐页清单。

#### 复现首次提交 fd4ca022 的失败与通过

以下命令从仓库根目录执行，使用独立临时副本、本地 Chrome 和空闲的 5199 端口。使用 npm 锁文件安装依赖。保持 CI 和 FRONTEND_CI_SCOPE 未设置，以便两个视口都运行。

```sh
repo=$(git rev-parse --show-toplevel)
work=$(mktemp -d)
git clone --local --no-checkout "$repo" "$work/repro"
cd "$work/repro"
git checkout --detach 5d71b0f5
spec=web/frontend/tests/knowledge-search-form.spec.mjs
git restore --source=fd4ca022 --staged --worktree -- "$spec"
cd web/frontend
npm ci
unset CI FRONTEND_CI_SCOPE
npx playwright test knowledge-search-form.spec.mjs --workers=1 --reporter=list
# 基线预期退出 1：两种视口的键盘焦点外边距均为 0px，期望 2px。
cd ../..
git checkout --detach fd4ca022
cd web/frontend
npx playwright test 'knowledge-.*\.spec\.mjs' --workers=2 --reporter=list
# 知识目录与开发夹具共 22 项。
```

本次也在独立目录展开 5d71b0f5 的前端源码和静态文件，只加入 fd4ca022 版本的 knowledge-search-form.spec.mjs。相同命令再次得到 2 项失败，均为 0px 与 2px 的差异。当前检索用例通过中文名称“检索语句”定位字段；提交空表单时，同时检查可见错误提示、字段引用的错误提示 ID 和读屏错误文字。

#### 复现 fd4ca022 的 21 项生产页面测试

继续在上述临时副本的 web/frontend 目录执行。生产页面按 /static/app/ 访问；同源图片、字体和翻译文件正常加载。Playwright 使用仓库的浏览器、语言、时区、测试目录及 API 请求拦截配置，只将开发服务器替换为本地静态文件服务。后者仅提供 /static/ 下的文件，不连接后端。

```sh
export ISSUE10_STATIC=$(mktemp -d)
mkdir -p "$ISSUE10_STATIC/static"
cp -R ../static/i18n "$ISSUE10_STATIC/static/"
cp ../static/logo.png ../static/penny-mark.png ../static/penny-wordmark.png ../static/favicon.ico ../static/site.webmanifest "$ISSUE10_STATIC/static/"
npm run build -- --outDir "$ISSUE10_STATIC/static/app"
cat > "$ISSUE10_STATIC/serve.mjs" <<'JS'
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { resolve,extname,sep } from 'node:path';
const base=resolve(process.env.ISSUE10_STATIC); const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.json':'application/json','.woff2':'font/woff2'};
http.createServer(async(req,res)=>{let path=new URL(req.url,'http://localhost').pathname;if (path.endsWith('/')) path+='index.html';
const file=resolve(base,'.'+path);if(!file.startsWith(base+'/static/')){res.writeHead(404);res.end();return}
try{const buf=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(buf)}catch{res.writeHead(404);res.end()}}).listen(5199,'127.0.0.1');
JS
cat > "$ISSUE10_STATIC/node.config.mjs" <<JS
import config from '$PWD/playwright.config.mjs';
export default { ...config, webServer: {
    command: 'node serve.mjs', cwd: process.env.ISSUE10_STATIC,
    url: 'http://127.0.0.1:5199/static/app/', reuseExistingServer: false
} };
JS
npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" 'knowledge-.*\.spec\.mjs' --grep-invert 'an unpaged Fluid table' --workers=1 --reporter=list
```

<a id="public-display"></a>

### 仪表盘、项目和 API 文档的只读展示

本批从 `cfb86170` 开始，清单检查提交为 `e071d13f`，API 文档实现与用例提交为 `e9063c0d`。三个页面仍标为“部分已验证”。

| 页面源码 | 本批运行的浏览器用例 | 验证内容及剩余事项 |
| --- | --- | --- |
| [dashboard/index.jsx](../../web/frontend/src/pages/dashboard/index.jsx) | [dashboard-recent-projects](../../web/frontend/tests/dashboard-recent-projects.spec.mjs) | 首次加载和刷新、四张摘要卡、键盘焦点、最近项目名称和空列表。沿用现有组件；图表筛选和数据缺失警告在此提交时待验证，后续结果见[本批复验](#public-display-gaps)。 |
| [projects/index.jsx](../../web/frontend/src/pages/projects/index.jsx)、[projects/detail.jsx](../../web/frontend/src/pages/projects/detail.jsx) | [project-list-library](../../web/frontend/tests/project-list-library.spec.mjs)、[project-summary-display](../../web/frontend/tests/project-summary-display.spec.mjs) | 目录筛选、清除后焦点、分页、深链接；只读详情标题、状态、置顶、描述及空描述。两处源码未改动。事实列表空态在此提交时待核对，后续结果见[本批复验](#public-display-gaps)。 |
| [api-docs/index.jsx](../../web/frontend/src/pages/api-docs/index.jsx) | [api-docs-catalog](../../web/frontend/tests/api-docs-catalog.spec.mjs)、[api-readonly-tabs](../../web/frontend/tests/api-readonly-tabs.spec.mjs) | 目录通过 `aria-current` 标出当前按钮，键盘切换及筛选回退与详情一致。共享 LoadingStatus 提供加载文字，失败信息使用 alert，键盘重新读取成功后清空提示。保留原有可见文字、按钮和选择回调。仅测试本地模拟目录，没有发送示例请求。 |

**复现修改前的两个缺口。** 在独立副本检出 `cfb86170`，仅从 `e9063c0d` 取出测试，然后在前端目录运行：

```sh
git restore --source=e9063c0d -- web/frontend/tests/api-docs-catalog.spec.mjs
cd web/frontend
unset CI FRONTEND_CI_SCOPE
npx playwright test api-docs-catalog -g 'local reference filters' --workers=1 --reporter=list
npx playwright test api-docs-catalog -g 'announces' --workers=1 --reporter=list
```

桌面浅色和手机深色各复现一次：第一组查不到具有当前状态的按钮；第二组能找到可见加载文字，但查不到具备 status 角色的提示。两组各有 2 项失败。补上当前状态后，第一组 2 项通过；补上加载与错误提示后，运行如下组合：

```sh
# 在 e9063c0d 的 web/frontend 目录；环境变量、生产构建和本地服务配置沿用上一节。
unset CI FRONTEND_CI_SCOPE
npx playwright test api-docs-catalog api-readonly-tabs dashboard-recent-projects project-list-library project-summary-display --workers=2 --reporter=list
npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" api-docs-catalog api-readonly-tabs dashboard-recent-projects project-list-library project-summary-display --workers=2 --reporter=list
```

本地结果：开发服务 21/21，临时生产包 21/21；完整 Node 检查 18/18。浏览器只使用模拟数据；远端 CI 未运行。

<a id="public-display-gaps"></a>

### 仪表盘筛选、数据缺失提示和项目记录空态

基线 `470c8de6`；源码与[浏览器用例](../../web/frontend/tests/public-display-gaps.spec.mjs)提交 `6b276a62`。使用桌面浅色（1440 像素）和手机深色（390 像素），均通过本地模拟 GET 读取数据。

| 位置 | 基线观察 | 修改或保留依据 |
| --- | --- | --- |
| [仪表盘图表状态筛选](../../web/frontend/src/pages/dashboard/vulnerability-overview.jsx) | 两个视口读取的无障碍名称都是 `selected`；现有翻译为“状态筛选”。 | 用 `aria-labelledby` 关联现有翻译，保留原 Select。通过键盘从“待处理”选择“已确认”时，只增加一次 `?status=confirmed` 读取；选择“全部状态”移除 `risk_status`，保留其他网址参数和键盘焦点。 |
| [仪表盘数据缺失提示](../../web/frontend/src/pages/dashboard/index.jsx) | 单个来源失败时，现有提示带有 alert 角色，说明有 1 项未加载；全部失败时说明本次未取得数据；恢复后提示消失。 | 两个视口均通过。保留现有 Banner，不增加第二处读屏提醒。 |
| [项目目录的共享事实黑板](../../web/frontend/src/pages/projects/index.jsx) | 首次读取尚未完成时，卡片已经显示“暂无事实”，没有 status 提示。源码也将摘要读取失败时返回的 null 解释为空列表。 | 用原有翻译分别呈现加载中、加载失败和成功后的空状态。保留已有记录的渲染分支和只读权限，确认摘要参数仍为 `fact_limit=6`。 |

**复现命令。** 在独立的基线副本中仅加入测试文件：`git restore --source=6b276a62 -- web/frontend/tests/public-display-gaps.spec.mjs`。进入 `web/frontend`，取消设置 `CI` 和 `FRONTEND_CI_SCOPE`。筛选名称修改前，`npx playwright test public-display-gaps -g 'chart status' --workers=1 --reporter=list` 两项失败。修改名称后、修改项目空态前，`npx playwright test public-display-gaps --workers=2 --reporter=list` 四项通过，两项项目空态失败。

修改后开发服务：`npx playwright test public-display-gaps project-empty-catalog dashboard-recent-projects --workers=2 --reporter=list`。生产包沿用本文的本地构建与服务命令，同一命令在 `test` 后加入 `-c "$ISSUE10_STATIC/node.config.mjs"`。组合测试还覆盖仪表盘刷新焦点、项目创建入口原有权限及取消操作。本地开发服务 18/18，临时生产包 18/18，完整 Node 检查 18/18。未运行远端 CI。

### #10 普通控件的剩余事项

以下按控件记录待验证的行为；各页面其余范围仍以文首逐页表和[源码清单](fluid-controls-inventory.md)为准。后文所列既有测试用来标出已经覆盖的范围，本批实际运行的文件见上一段。

| 控件或位置 | 保留现有实现的原因及证据 |
| --- | --- |
| 项目记录编辑器的摘要输入框、分类与置信度选择器、置顶复选框 | [字段源码](../../web/frontend/src/pages/projects/fact-form.jsx)仍管理草稿和弹层位置；[记录确认用例](../../web/frontend/tests/project-fact-confirmation.md)覆盖确认操作；[已有记录编辑](#record-role-drafts)已验证原字段、校验、失败草稿和取消。正反向 Tab 顺序及禁用字段现已[复验](#issue10-criteria)。 |
| 资产概览表格中的截断提示；资产导入的文件选择和文本预览 | [概览源码](../../web/frontend/src/pages/asset-overview/index.jsx)的 TooltipText 已验证悬停与焦点；[导入弹窗](../../web/frontend/src/pages/asset-library/components/AssetImportModal.jsx)的文件选择、取消、预览与错误反馈已[验证](#asset-preview-skill-cancel)，未提交导入。已有[资产归属选择器用例](../../web/frontend/tests/asset-project-picker.spec.mjs)覆盖筛选、清除和取消，不重复计为缺口。 |
| 资产编辑器的环境选择、标签输入 | 已比较候选组件。[环境选择](../../web/frontend/tests/asset-editor-environment-keyboard.md)清空后重新展开时首次方向键不同；[标签输入](../../web/frontend/tests/asset-editor-tags.md)的输入法回车、超限片段及标签按键行为不同。保留原组件。 |
| 智能体目录行内详情按钮、编辑表单的名称和说明 | [目录源码](../../web/frontend/src/pages/agents-management/index.jsx)保留原按钮与表单；[详情抽屉](../../web/frontend/tests/agent-catalog-detail.spec.mjs)已有焦点回归，[编辑入口和两个文字字段](#editor-filter-menus)已核对原值、Tab 顺序和取消后的恢复，提交校验未在此批运行。 |
| 角色编辑抽屉的筛选输入、选择器和跨页复选框 | [抽屉源码](../../web/frontend/src/pages/roles-management/role-editor-drawer.jsx)维护本页和已选记录；[目录测试](../../web/frontend/tests/roles-catalog-display.spec.mjs)覆盖目录，[抽屉跨页保留与取消](#record-role-drafts)已验证。筛选与跨页选择的组合已[复验](#editor-filter-menus)。 |
| 技能统计的单行清空和页头清空按钮 | [页面源码](../../web/frontend/src/pages/skills-monitor/index.jsx)分别绑定单条和全部操作；[既有用例](../../web/frontend/tests/skill-stats-refresh.md)覆盖刷新。按钮显隐、焦点及取消已[验证](#asset-preview-skill-cancel)，未触发清空。 |
| 权限管理抽屉中的字段和选择菜单 | [角色文字字段](../../web/frontend/tests/rbac-role-text-fields.spec.mjs)已有本地校验和取消证据；[抽屉记录](../../web/frontend/tests/rbac-drawer-display/README.md)记录外观。[页面内菜单显示与焦点](#editor-filter-menus)已验证，分配和凭据操作保持原状。 |

知识管理的 Semi Form 继续负责校验和字段状态，Space 负责排列；[知识表单验证](../../web/frontend/tests/knowledge-search-form.spec.mjs)已有证据。仪表盘图表筛选与数据缺失提示均保留现有组件并通过本批行为检查。Chat、系统设置和顶栏审批由现有专项处理；接口调试、工作流配置及执行类入口未纳入本批普通控件验收。仅检查公共外壳的页面仍保留原标记。

<a id="asset-preview-skill-cancel"></a>

### 资产展示、导入预览与技能统计取消

以 `918af057` 为基线，`e3ce66e9` 加入浏览器用例。三处已有实现满足下列检查条件，保留现有组件。测试使用模拟账户、虚构馆藏和本地文件内容；桌面浅色宽度为 1440 像素，手机深色宽度为 390 像素。

| 位置和源码 | 测试与结果 | 验证范围 |
| --- | --- | --- |
| 资产概览的目标与来源文字：[页面](../../web/frontend/src/pages/asset-overview/index.jsx)、[TooltipText](../../web/frontend/src/pages/asset-library/components/AssetBits.jsx) | [长文字用例](../../web/frontend/tests/asset-overview-long-text.spec.mjs)。保留原有 34、14 个字符的截断长度。悬停显示全文，移出后关闭；从行内按钮按 Shift+Tab 依次到达来源和目标，均有完整读屏说明，Escape 关闭后焦点留在原处。短书名没有额外的 Tab 停靠点。 | 覆盖概览的两列。资产库与其他页面的调用方未改动。 |
| 资产导入：[AssetImportModal](../../web/frontend/src/pages/asset-library/components/AssetImportModal.jsx)、[本地解析](../../web/frontend/src/pages/asset-library/components/assetCsv.js) | [文件用例](../../web/frontend/tests/local-import-skill-cancel.spec.mjs)。按回车打开浏览器文件选择器，选取内存中的 CSV 后显示文件名和馆藏预览。模拟文件输入框的 cancel 事件后，原预览保留。扩展名不支持时显示格式提示，JSON 损坏时显示解析错误、撤下预览并禁用提交。取消抽屉后再次打开，草稿与错误已清除。 | 模拟了浏览器接收的取消事件，未人工操作系统文件窗口。没有点击导入或触发任务。 |
| 技能统计：[SkillsMonitorPage](../../web/frontend/src/pages/skills-monitor/index.jsx)、[确认弹窗](../../web/frontend/src/components/ui.jsx) | [显隐和取消用例](../../web/frontend/tests/local-import-skill-cancel.spec.mjs)、[刷新用例](../../web/frontend/tests/skill-stats-refresh.spec.mjs)。只读账户没有清空入口；具备删除权限时显示页头入口，单行按钮仅在调用数大于零时出现。逐个用键盘打开确认弹窗并取消，焦点回到各自的按钮，统计读取次数不变。刷新仍保留等待期间的键盘行为。 | 只使用模拟 GET，没有确认清空。计数清除和删除请求不在这批验收范围。 |

**复现命令**（在 `web/frontend` 运行；本地静态包构建及服务配置见本文前文）：

```sh
unset CI FRONTEND_CI_SCOPE
npx playwright test asset-overview-long-text local-import-skill-cancel skill-stats-refresh --workers=2 --reporter=list
npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" asset-overview-long-text local-import-skill-cancel skill-stats-refresh --workers=2 --reporter=list
```

此批结束时，项目记录编辑、角色编辑器跨页选择尚待验证，后续见[编辑草稿复验](#record-role-drafts)。智能体编辑字段与权限管理抽屉的菜单后来已[复验](#editor-filter-menus)。资产编辑器的环境选择与标签输入继续保留已记录的行为差异。

本地结果：开发服务 10/10、临时生产包 10/10、完整 Node 检查 18/18。没有提交构建产物或运行远端 CI。

<a id="record-role-drafts"></a>

### 项目记录编辑与角色目录跨页选择

基线 `6a5f3d82`，修改和新增用例 `d9e996ea`。桌面浅色宽度 1440 像素，手机深色宽度 390 像素，均使用本地模拟数据。

| 位置 | 本批证据及处理 | 范围 |
| --- | --- | --- |
| [项目记录编辑](../../web/frontend/src/pages/projects/fact-form.jsx) | [编辑草稿用例](../../web/frontend/tests/project-record-edit-draft.spec.mjs)。从已有行打开编辑抽屉，核对九个字段，含自定义分类、已确认状态、置顶、正文和关联文字。清空摘要或审核说明时均显示原错误，没有写请求。模拟保存返回 503 后，修改的摘要、正文、审核说明和置顶状态仍保留；取消后焦点回到行内编辑按钮，再次打开恢复原值。两个视口均通过，保留原字段。 | 每例只收到一次模拟失败的 PUT，没有成功保存。已有[新增记录用例](../../web/frontend/tests/fluid-fact-review.spec.mjs)单独覆盖创建和重试；本批未运行其中其他场景。 |
| [角色编辑抽屉内的分页和复选框](../../web/frontend/src/pages/roles-management/role-editor-drawer.jsx) | [跨页选择用例](../../web/frontend/tests/role-catalog-page-selection.spec.mjs)。22 条虚构馆藏记录、每页 20 条；Tab 移动焦点，空格勾选，两页往返后选择保留。取消并重新打开后，仅保留原有选择。基线在末页禁用“下一页”后失去抽屉内焦点，Escape 未关闭抽屉，两个视口均复现。现有分页控件保留，在首末页通过键盘翻页时将焦点移至原分页区域，Escape 可正常关闭。 | 仅修改本页焦点；没有保存角色、分配权限或执行工具。抽屉的模拟业务请求均为 GET。目录主表自身的每页 20 条、记录区间和分页键盘操作已有[目录测试](../../web/frontend/tests/roles-catalog-display.spec.mjs)，不重复实现。 |

**同类证据。** 本批同时复跑了[智能体目录只读详情](../../web/frontend/tests/agent-catalog-detail.spec.mjs)的键盘进入、关闭及焦点返回，以及[权限管理角色文字字段](../../web/frontend/tests/rbac-role-text-fields.spec.mjs)的新建和编辑初值、必填校验、取消及重新打开。两者保留现有实现。这些结果不涵盖智能体编辑器、权限管理嵌套菜单或角色筛选后跨页选择。

**复现。** 在独立副本检出 `6a5f3d82`，从 `d9e996ea` 仅恢复上述两个新增的测试文件。在 `web/frontend` 执行：

```sh
unset CI FRONTEND_CI_SCOPE
npx playwright test project-record-edit-draft role-catalog-page-selection --workers=2 --reporter=list
```

修改前实际结果：项目编辑 2 项通过，角色分页 2 项在末页按 Escape 后抽屉仍可见。最终用例另外明确检查此时焦点在抽屉内。修改后使用以下命令复验；静态包构建和服务沿用本文前述配置。

```sh
npx playwright test project-record-edit-draft role-catalog-page-selection agent-catalog-detail rbac-role-text-fields --workers=2 --reporter=list
npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" project-record-edit-draft role-catalog-page-selection agent-catalog-detail rbac-role-text-fields --workers=2 --reporter=list
```

本地结果：开发服务 8/8，临时生产包 8/8，完整 Node 检查 18/18。未运行远端 CI，构建产物仅存于临时目录。

<a id="editor-filter-menus"></a>

### 智能体文字字段、角色筛选与平台权限抽屉菜单

基线 `7104d90f`，实现与测试提交 `cf6a094e`。桌面浅色（1440 像素）和手机深色（390 像素）均使用本地模拟数据。仅增加智能体目录编辑按钮的无障碍名称；表单、请求和权限判断沿用原实现。

| 源码 | 浏览器证据 | 处理结果 |
| --- | --- | --- |
| [智能体目录](../../web/frontend/src/pages/agents-management/index.jsx) | [编辑文字字段](../../web/frontend/tests/agent-catalog-editor-text.spec.mjs)：原按钮只有图标，按“编辑 馆藏编目”查找时两个视口均失败。补充名称后可用 Enter 打开；名称和描述显示原值，Tab 与 Shift+Tab 在两个字段间移动；取消后焦点回到对应行的入口，再次打开恢复原值。 | 保留 Semi Form.Input 的原有字段绑定、初值及取消行为。未提交表单，未操作执行类字段。 |
| [角色编辑抽屉](../../web/frontend/src/pages/roles-management/role-editor-drawer.jsx) | [筛选与跨页勾选](../../web/frontend/tests/role-catalog-page-selection.spec.mjs)：23 个条目中有 22 个匹配“馆藏”。在第二页输入筛选后回到第一页；在两页分别用空格勾选。清除搜索后，之前被筛选隐藏的原有勾选及跨页草稿均保留；取消并重新打开，仅剩原有勾选。 | 保留现有搜索框、分页和复选框。每页仍请求 20 条；未保存角色。 |
| [角色和用户表单](../../web/frontend/src/pages/platform-rbac/index.jsx)、[资源表单](../../web/frontend/src/pages/platform-rbac/ResourceGrant.jsx) | [完整页面用例](../../web/frontend/tests/rbac-page-display.spec.mjs)：检查数据范围、角色、用户、资源类型和选择资源五个菜单。打开后可见选项在当前抽屉内；方向键操作后，当前选项的无障碍引用指向抽屉内的选项，焦点也在抽屉内。Escape 关闭整个抽屉，焦点回到对应入口。 | 保留 Semi Select 与现有菜单位置。结果与既有[模拟表单对照](../../web/frontend/tests/rbac-drawer-display/README.md)中的 Escape 行为一致。没有确认选项、提交授权或修改权限。 |

**复现：**在独立的 `7104d90f` 副本，仅从 `cf6a094e` 加入 `web/frontend/tests/agent-catalog-editor-text.spec.mjs`。进入 `web/frontend`，取消设置 `CI` 和 `FRONTEND_CI_SCOPE` 后，运行 `npx playwright test agent-catalog-editor-text --reporter=list`，原编辑入口的名称断言两项失败。修改后从同一目录执行以下命令；静态包构建和服务配置见本文前文。

```sh
npx playwright test agent-catalog-editor-text role-catalog-page-selection rbac-page-display --workers=2 --reporter=list
npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" agent-catalog-editor-text role-catalog-page-selection rbac-page-display --workers=2 --reporter=list
```

本段只覆盖上述普通字段、筛选和菜单；不以这些结果作为整页迁移、智能体执行或授权写入的验收记录。

本地结果：开发服务 12/12，临时生产包 12/12，完整 Node 检查 18/18。远端 CI 未运行。


<a id="issue10-criteria"></a>

### #10 四项验收条件：31 个原入口

**结论：#10 继续开放。** 已按[父规格 #4](https://github.com/Onsen626/CyberStrikeAI/issues/4)原顺序核对 31 个入口。以下结论限于本地分支，未修改 PR #29 的固定提交 `1e970cea`，也未据此判定该提交的 CI 结果。

1. **控件及证据位置。** 29 个注册页面均可在[生成的源码清单](fluid-controls-inventory.md#页面清单)按入口查到直接引用和源文件；同文另列公共外壳与共享组件内部的控件。上文五列表记录每页的控件位置、浏览器证据、功能缺口和保留理由。下表第一栏之后列出一项可复查的代表证据。仅检查源码或外壳的入口不计入交互验收。
2. **等效替换。** 表中“待验”表示尚缺候选替换或组合的行为对照，不计为已完成；“原行为通过”仅说明原控件通过了列出的用例。已证实有差异的候选单独列出。历史上失败、后来已修复的候选不列为当前例外。
3. **结构与使用行为。** 单列已核对的入口、权限提示、移动布局或键盘行为。四个独立入口指知识管理、检索历史、技能管理和技能状态。工作流结构及聊天输入与阅读位置分别核对；不同权限和窗口尺寸的人工验收沿用[原记录](fluid-status-text-review.md)，未完成项继续开放。
4. **首次访问与生产资源。** “首访”均指本次在新建的本地生产静态包运行[逐页测试](../../web/frontend/tests/ui.spec.mjs)的对应 `registry: 页面名` 用例：29 项均通过，包含页面标题、模拟读取、零业务写入和无未捕获异常。两个旧入口单独检查。该列不证明所有延迟打开的控件、部署环境资源或首访性能。临时构建与本工作分支已提交的 `web/static/app` 目录比对有差异（`diff -qr` 退出 1）；资源一致性和远端 CI 均留给固定版本的集成验收。

<!-- issue10-criteria-start -->
| 原入口 | 条件 1：源码清单之外的代表证据 | 条件 2：替换、待验或例外 | 条件 3：已核对与仍开放的行为 | 条件 4：生产静态包 |
| --- | --- | --- | --- | --- |
| `dashboard` | [定向用例](../../web/frontend/tests/dashboard-recent-projects.spec.mjs) | 摘要卡、进度条和近期目录已有回归；[“全部项目”和“查看全部”](#仪表盘目录按钮)已验证。其余图表与操作按钮仍待对照。 | 桌面与窄屏的名称换行、键盘导航和刷新有证据；其余图表未全验。 | 首访通过 |
| `chat` | [定向用例](../../web/frontend/tests/chat-history-list.spec.mjs) | 侧栏目录、加载和筛选已验证；输入区及审批卡按专项保留。 | 已有输入草稿、换行与历史阅读位置用例；#19 和人工浅深色检查单独结论。 | 首访通过 |
| `deep-assessments` | [定向用例](../../web/frontend/tests/read-only-progress-surfaces.spec.mjs) | 列表进度已有验证；表单和其他图表待验。 | 只读覆盖；测评及任务行为未执行。 | 首访通过 |
| `hitl` | [定向用例](../../web/frontend/tests/hitl-log-table.spec.mjs) | 日志列表、筛选和抽屉已有验证；审批面板其他控件待验。 | 日志分页及只读详情已有回归；审批策略未检查或修改。 | 首访通过 |
| `tool-guard` | [定向用例](../../web/frontend/tests/settings-tab-navigation.spec.mjs) | 已合并至设置分区；不计独立页面替换。 | 原地址重定向至设置的调用拦截页签；只读账号保存入口禁用。 | 旧地址重定向，桌面与手机通过 |
| `projects` | [定向用例](../../web/frontend/tests/project-record-edit-draft.spec.mjs) | 目录和详情摘要已验证；[项目资产导航和记录详情关闭](#项目详情的两个只读按钮)已验证；[记录摘要、显示选项及置顶](#项目记录的八个控件)已验证；列表与编辑表单的四个选择器因展开后键盘焦点不同保留。[设置状态选择器](../../web/frontend/tests/project-settings-status.md)因键盘高亮差异保留。 | 全表单正反向 Tab、关闭返回焦点；已有草稿、失败重试及分页证据。 | 首访通过 |
| `asset-overview` | [定向用例](../../web/frontend/tests/asset-overview-long-text.spec.mjs) | 只读字体、长文字提示、周期和进度条已验证；其他操作入口未验。 | 目标和来源列在桌面和窄屏均可悬停、聚焦、Escape 关闭。 | 首访通过 |
| `asset-library` | [定向用例](../../web/frontend/tests/local-import-skill-cancel.spec.mjs) | 导入预览及取消已验证；[环境选择](../../web/frontend/tests/asset-editor-environment-keyboard.md)重开后的键盘高亮不同；[标签输入](../../web/frontend/tests/asset-editor-tags.md)在输入法回车、分隔和标签按键上有差异。其他表单待验。 | 页内菜单、预览、空态及焦点有证据；实际导入未执行。 | 首访通过 |
| `info-collect` | [源码与外壳核对](../../web/frontend/tests/ui-inventory.test.mjs) | 仅外壳；查询表单及结果区域待验。 | 首次打开不启动查询；其他权限和手机交互待验。 | 首访通过 |
| `vulnerabilities` | [定向用例](../../web/frontend/tests/fluid-record-tables.spec.mjs) | 已验证只读表格；带操作权限的嵌套抽屉待验，保留旧实现。 | 已有选中与行操作分离的证据；权限组合及嵌套弹窗未全验。 | 首访通过 |
| `tasks` | [定向用例](../../web/frontend/tests/task-tabs.spec.mjs) | 队列表格、分页和页签已验证；其他录入控件待验。 | 已核对页签、浏览器返回及既有查询；运行控制未验。 | 首访通过 |
| `workflows` | [定向用例](../../web/frontend/tests/workflow-tabs.spec.mjs) | 目录和历史表格、页签、只读详情已验证；配置编辑器待验。 | 保留结构、深链接和分页；节点编辑和运行行为未验。 | 首访通过 |
| `webshell` | [源码与外壳核对](../../web/frontend/tests/ui-inventory.test.mjs) | 仅外壳；连接资料、详情显示和内部控件待验。 | 保留入口；连接、文件及终端交互未验。 | 首访通过 |
| `c2-listeners` | [源码与外壳核对](../../web/frontend/tests/ui-inventory.test.mjs) | 仅外壳；页面内表单和状态显示待验。 | 保留入口；启停、权限及手机交互未验。 | 首访通过 |
| `c2-sessions` | [源码与外壳核对](../../web/frontend/tests/ui-inventory.test.mjs) | 仅外壳；只读详情和内部页签待验。 | 保留入口；会话操作及手机布局未全验。 | 首访通过 |
| `c2-tasks` | [源码与外壳核对](../../web/frontend/tests/ui-inventory.test.mjs) | 仅外壳；记录筛选、列表和输入控件待验。 | 保留入口；任务操作及权限组合未验。 | 首访通过 |
| `c2-payloads` | [源码与外壳核对](../../web/frontend/tests/ui-inventory.test.mjs) | 仅外壳；资料表单与页面内展示待验。 | 保留入口；生成和运行均未验。 | 首访通过 |
| `c2-events` | [源码与外壳核对](../../web/frontend/tests/ui-inventory.test.mjs) | 仅外壳；事件筛选和详情抽屉待验。 | 保留入口；筛选键盘顺序及手机详情待验。 | 首访通过 |
| `c2-profiles` | [源码与外壳核对](../../web/frontend/tests/ui-inventory.test.mjs) | 仅外壳；配置表单和字段反馈待验。 | 保留入口；未操作配置或核对全部权限。 | 首访通过 |
| `chat-files` | [定向用例](../../web/frontend/tests/chat-files-row-navigation.spec.mjs) | 所列普通控件已验；保留原生文件选择，真实文件传输未验。 | 列表导航、键盘及草稿有用例；实际上传下载未验。 | 首访通过 |
| `mcp-monitor` | [定向用例](../../web/frontend/tests/public-navigation.spec.mjs) | 独立页面已撤回。旧页头刷新和状态选择器的候选差异仅作历史记录。 | 导航不再列出该页，旧网址显示 404，不读取监控数据。 | 旧网址 404，桌面与手机通过 |
| `mcp-management` | [源码与外壳核对](../../web/frontend/tests/ui-inventory.test.mjs) | 仅外壳；目录、表单及页面操作按钮待验。 | 入口保留；接入与启停操作未验。 | 首访通过 |
| `knowledge-retrieval-logs` | [定向用例](../../web/frontend/tests/retrieval-history-controls.spec.mjs) | 所列目录、筛选、分页与详情已验；人工检查仍开放。 | 独立入口已打开；键盘刷新、截断提示、取消回焦有证据。 | 首访通过 |
| `knowledge-management` | [定向用例](../../web/frontend/tests/knowledge-readonly-records.spec.mjs) | 目录、只读结果、检索表单和[知识条目编辑字段](#知识条目编辑复验)均有证据。保留字段校验与布局依赖。 | 目录焦点、权限、编辑草稿取消和正文换行已核对；未验证真实写入。 | 首访与编辑字段复验通过 |
| `skills-monitor` | [定向用例](../../web/frontend/tests/skill-stats-refresh.spec.mjs) | 刷新和统计文字已有替换；清空按钮显隐及取消通过，未验证实际清空。 | 独立入口已打开；键盘等待状态及鼠标重复点击有证据。 | 首访通过 |
| `skills-management` | [定向用例](../../web/frontend/tests/fluid-skills.spec.mjs) | 目录、普通资料表单和刷新已验，字段校验沿用原组件。 | 独立入口已打开；权限与草稿有用例，人工主题检查仍开放。 | 首访通过 |
| `agents-management` | [定向用例](../../web/frontend/tests/agent-catalog-display.spec.mjs) | 目录和普通编辑字段已验；其他配置字段待验。 | 本次复验目录名称、标签、说明和焦点；未执行代理。 | 首访通过 |
| `roles-management` | [定向用例](../../web/frontend/tests/roles-catalog-display.spec.mjs) | 目录已迁移；筛选与跨页勾选已验，其他编辑器选择菜单待验。 | 本次复验目录首末页和窄屏滚动；角色能力和写入未验。 | 首访通过 |
| `platform-rbac` | [定向用例](../../web/frontend/tests/rbac-page-display.spec.mjs) | 目录、普通字段、三个抽屉的菜单已验；凭据及分配表单其余控件待验。 | 已核对菜单位于抽屉内、Escape 和返回焦点；未授权写入。 | 首访通过 |
| `settings` | [定向用例](../../web/frontend/tests/settings-tab-navigation.spec.mjs) | 各分区部分已验；[审计双日期](../../web/frontend/tests/audit-dates/README.md)的直接候选缺少秒级输入，组合候选未保留原清除入口且依赖未声明参数，保留原组件。 | 设置页签、受限读取及手机导航有用例；#24 与人工验收独立记录。 | 首访通过 |
| `api-docs` | [定向用例](../../web/frontend/tests/api-docs-catalog.spec.mjs) | 只读目录、选择、筛选、加载及错误提示已验；调试表单未验。 | 已核对键盘选择、焦点及空态；未发送示例请求。 | 首访通过 |
<!-- issue10-criteria-end -->

**本次表单检查。** 在 `3c5709f7` 的应用源码上增加测试，提交 `62dab3ed`。从抽屉取得焦点开始，依次检查关闭、记录标识、分类、摘要、置信度、关联 ID、审核说明、正文、关系、置顶、取消、保存，以及从末尾返回开头；随后用 Shift+Tab 逆序检查。待确认记录跳过已禁用的审核说明。Escape 回到原编辑按钮，整个用例没有写请求。开发服务 4/4，无需修改产品代码。

**本次本地复验命令和结果。** 在 `web/frontend` 内取消设置 `CI` 和 `FRONTEND_CI_SCOPE`；生产包使用前文同一套临时目录、Node 静态服务和模拟读取配置。

```sh
npx playwright test project-record-edit-draft -g 'Tab order' --workers=1 --reporter=list
npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" ui.spec.mjs project-record-edit-draft roles-catalog-display agent-catalog-display -g 'registry: every lazy page|Tab order for|default role, 20 per page|catalog tags, filenames' --workers=3 --reporter=list
npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" public-navigation settings-tab-navigation -g 'public navigation at|keeps the existing read-only policy and route' --workers=2 --reporter=list
```

静态包第一组 37/37（29 页首访、4 项表单、4 项普通目录），第二组 4/4（两个旧入口，各两个视口）。从仓库根目录执行 `go test ./internal/app -run TestSPA -count=1` 通过，使用的是本分支仓库内的入口和资源。新增清单完整性测试最初匹配 0 行，补齐后 31 个原入口各出现一次，代表证据文件均存在；与 #4 原表逐行比对，顺序一致。`node --test web/frontend/tests/*.test.mjs` 共 19 项通过。所有新提交只包含测试和记录。

### #8 前置验收：实际页面的表格行为

以下核对 [#8 的四项验收条件](https://github.com/Onsen626/CyberStrikeAI/issues/8)。测试从应用的页面入口进入，浏览器拦截接口并返回模拟记录。源码路径相对于 `web/frontend/src/pages/`，用例位于 `web/frontend/tests/`。

| 条件 | 页面入口与源码 | 浏览器检查 |
| --- | --- | --- |
| 1、2：分页、刷新、加载、中文文案 | `#/knowledge-management` → `knowledge-management/index.jsx` | `knowledge-table.spec.mjs` 前两项：35 条资料，每页 10 条时第二页首条为 11，总数仍为 35，请求含 `limit=10&offset=10`；切换到 20 条返回首页。中文条数选项按 10、20、50、100 排列。刷新等待读取时显示忙碌状态，完成后显示“暂无数据”。 |
| 2、3：不分页及列渲染 | `#/knowledge-retrieval-logs` → `knowledge-retrieval-logs/index.jsx` | `fluid-section-card.spec.mjs`：读取参数保留 `limit=50`，25 条记录全部显示，没有表格分页栏。在末行分别用回车打开查询标题和详情按钮，两次都显示第 25 条记录；Escape 关闭后焦点回到对应按钮。 |
| 3：调用页面控制复选框状态 | `#/asset-library` → `asset-library/components/AssetTable.jsx` 与 `asset-library/index.jsx`；`#/vulnerabilities` → `vulnerabilities/List.jsx` 与 `vulnerabilities/index.jsx` | `fluid-record-tables.spec.mjs` 四项：资产页按 ID 和所选记录更新数量，跨项目选择时禁用批量删除，翻页清除选择；键盘选择保留半选状态。记录列表勾选单行后地址未变、没有详情弹窗；全选和取消同步更新，页面保留原有按钮显隐。 |
| 3：行标识和操作按钮 | `#/projects` → `projects/index.jsx` | `project-list-actions.spec.mjs`：在 B 行打开编辑时显示 B 的名称；取消后仍选中 A，焦点回到触发按钮。取消其他操作也未读取 B 或 C 的详情。点击 B 的普通名称单元格后，地址切换至 B 并读取 B 的详情。 |
| 4：证据范围 | 上述五处实际调用页 | 知识表格第三项单独验证开发夹具，本表不计入该项。共享组件的 `getCheckboxProps` 逐行禁用选项在本分支没有实际页面调用方，保留为未验证；真实后端及写入结果未验证。资产详情抽屉关闭由另项负责。 |

复验：在 `web/frontend` 使用本机 Chrome。静态服务配置及构建命令见本文前面的 `ISSUE10_STATIC` 配置。本批只修改测试和文档，沿用相同应用源码的静态包。

```sh
unset CI FRONTEND_CI_SCOPE
pattern='knowledge list |knowledge history uses Fluid|asset header selects|finding header toggles|finding readers|asset readers|header and row actions open and cancel'
npx playwright test knowledge-table fluid-section-card fluid-record-tables project-list-actions -g "$pattern" --workers=2 --reporter=list
npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" knowledge-table fluid-section-card fluid-record-tables project-list-actions -g "$pattern" --workers=2 --reporter=list
```

本地结果：开发服务 8/8，临时生产包 8/8。仓库根目录运行 `node --test web/frontend/tests/*.test.mjs`，19/19 通过。未运行远端 CI。

### 仪表盘目录按钮

在 `d87c7c83` 上，两个原按钮的读屏名称都包含末尾图标名 `arrow_right`。保留原图标及名称。桌面浅色（1440 像素）和窄屏深色（390 像素）均检查按钮高度 24 像素、左右各 12 像素、文字与右箭头间距 8 像素，以及 16 × 16 像素的箭头垂直居中。两种主题分别保留原紫色和白色。Tab 移出再按 Shift+Tab 返回按钮；分别使用回车、空格、鼠标点击，每次只新增一个目的地址：“全部项目”前往 `#/projects`，“查看全部”前往 `#/vulnerabilities`。测试拦截导航，只读取仪表盘模拟数据。

从 `web/frontend` 运行 `npx playwright test dashboard-recent-records -g 'directory header' --reporter=list`。基线的两项用例在检查 Fluid 按钮时失败；替换后，开发服务和临时生产包各通过 2/2。生产包使用本文的静态服务配置，在命令的 `test` 后加入 `-c "$ISSUE10_STATIC/node.config.mjs"`。基线与修改版均未打开目的页面。

开发服务回归：`npx playwright test dashboard-recent-records dashboard-recent-projects --workers=2 --reporter=list` 通过 18/18。仓库根目录运行 `node --test web/frontend/tests/*.test.mjs` 通过 19/19。

### 项目记录的八个控件

基线 `4f1b7866`，入口 `#/projects?id=fixture-project&tab=facts`。使用[馆藏记录用例](../../web/frontend/tests/project-record-edit-draft.spec.mjs)拦截接口。

| 位置 | 控件和结论 | 可观察的行为 |
| --- | --- | --- |
| `facts-panel.jsx` | “隐藏废弃”“仅待补全”使用 Fluid Checkbox | 原名称保持；初始分别为选中、未选中。点击文字或按空格改变选项；请求保留 `limit=200`、`include_link_counts=true`、已选分类和置信度。取消隐藏时省略 `exclude_deprecated`；仅在勾选待补全时发送 `sparse_only=true`。 |
| `fact-form.jsx` | 摘要使用 Fluid Input，置顶使用 Fluid Checkbox | 新增时摘要为空、未置顶；已有馆藏记录读回原值。读屏名称、空格切换、九字段正反向 Tab、取消后返回原按钮保持。模拟更新返回 503 时显示错误，保留编辑草稿；取消重开恢复原值。 |
| 两个文件各两处 | 列表分类、列表置信度、编辑分类、编辑置信度保留 Semi Select | 同一页面逐项按回车展开并等待选项可见。原版四处均保持焦点在触发器，方向键后按回车可确认。直接替换为 Fluid Select 后四处触发器均失去焦点。编辑回显还验证了自定义分类；新增默认为备注、待确认。 |

**复验命令**（在 `web/frontend` 运行，开发服务端口 5199，使用仓库浏览器模拟接口）：

```sh
# 在基线临时副本放入本提交的 tests/project-record-edit-draft.spec.mjs 后执行
npx playwright test project-record-edit-draft -g 'catalog display|edit a catalog' --workers=2 --reporter=list
# 替换后的分支
npx playwright test project-record-edit-draft --reporter=list
# 仅在此提交的临时副本中对照四处选择器
(cd ../.. && git apply web/frontend/tests/comparisons/project-record-select.diff)
npx playwright test project-record-edit-draft -g 'keeps focus on the expanded selector' --reporter=list --timeout=12000
(cd ../.. && git apply -R web/frontend/tests/comparisons/project-record-select.diff)
```

基线两种视口的四项定向测试均在 Fluid 控件标记检查处失败。选择器候选四项均在展开后的焦点检查处失败，比较补丁仅供测试使用。生产包复验采用本文已有的 `ISSUE10_STATIC` 服务配置。

开发服务及临时生产包各通过 13/13。生产包命令：`npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" project-record-edit-draft --reporter=list`。从仓库根目录运行 `node --test web/frontend/tests/*.test.mjs`，19/19 通过。未运行远端 CI。

**四个选择器的组合对照（`36197438`）**：保留 Semi。此次在实际项目页面使用仓库已有的 `Combobox + ComboboxInput + ComboboxContent + ComboboxList + ComboboxItem`，沿用原选项、受控值和修改回调。组合用法来自 `asset-library/components/AssetFilterBar.jsx`，菜单使用现有抽屉提供的容器。未重复运行上次直接替换 Select 的候选。

| 步骤 | 原版行为 | Fluid 组合实测 |
| --- | --- | --- |
| 从关闭状态按回车 | 四处均展开，焦点保留在触发器上；编辑菜单在抽屉内。 | 四处均未展开。 |
| 展开后按下方向键、回车 | 列表分类显示“target（目标）”、置信度显示“待确认”；查询分别包含 `category=target`、`confidence=tentative`。编辑时从自定义分类和已确认开始，相同操作分别显示“auth（认证）”和“已确认”。 | 单独将展开键换为下方向键后，四处均可展开并保留输入焦点，编辑菜单也在抽屉内。随后相同的下方向键、回车在列表得到原值；编辑分类却显示“target（目标）”，编辑置信度显示“已废弃”。 |
| 再展开，移动一项后按 Escape | 列表保留已选值、没有新增读取，焦点回到筛选框。编辑抽屉整体关闭，焦点回到原行的编辑按钮；重新打开后显示原记录值。 | 使用下方向键展开的列表两项均通过取消及焦点检查。编辑两项在确认值检查处已经失败，未计为通过。 |

复验在含本次测试的独立副本中执行，目录为 `web/frontend`。两个补丁只供对照，不进入应用构建。用例仅使用模拟接口；四项选择器用例没有写请求。

```sh
pattern='keeps focus on the expanded selector'
npx playwright test project-record-edit-draft -g "$pattern" --reporter=list
(cd ../.. && git apply web/frontend/tests/comparisons/project-record-combobox.diff)
npx playwright test project-record-edit-draft -g "$pattern" --reporter=list --timeout=6000
(cd ../.. && git apply web/frontend/tests/comparisons/project-record-combobox-arrow.diff)
npx playwright test project-record-edit-draft -g "$pattern" --reporter=list --timeout=7000
(cd ../.. && git apply -R web/frontend/tests/comparisons/project-record-combobox-arrow.diff && git apply -R web/frontend/tests/comparisons/project-record-combobox.diff)
```

上述三次对照依次为原版 4/4、组合使用原展开键 0/4、组合使用下方向键展开 2/4。四处均缺少原回车展开行为，两处编辑字段还有确认值差异；未增加键盘事件处理或修改共享组件。

保留原实现后，开发服务完整记录表单测试 13/13，临时生产包的四项选择器检查 4/4，完整 Node 检查 19/19。

### 项目详情的两个只读按钮

基线 `9f718bc3`。复用 [项目概要测试](../../web/frontend/tests/project-summary-display.spec.mjs) 和 [刷新及只读权限用例](../../web/frontend/tests/project-detail-refresh.spec.mjs)。桌面浅色和窄屏深色分别为 1440 和 390 像素。两处仅替换按钮和对应样式，保留原回调。

| 位置 | 基线与 Fluid 实测 |
| --- | --- |
| `projects/detail.jsx`：“项目资产” | 中文按钮 80 × 32 像素。Tab 进入刷新按钮，Shift+Tab 返回。鼠标、回车和空格每次只产生一次导航。虚构项目 ID 为 `library&edition=2`，浏览器拦截到的目的地址始终为 `#/asset-library?project_id=library%26edition%3D2`。保留 `asset:read` 条件，未打开资产库。 |
| `projects/fact-detail.jsx`：页脚“关闭” | 中文按钮 52 × 32 像素。打开馆藏记录并读取模拟正文后，鼠标、回车和空格均关闭抽屉，焦点回到打开它的同一条记录摘要。未操作编辑按钮，没有写请求。 |

从 `web/frontend` 运行：
```sh
npx playwright test project-summary-display -g 'directory navigation' --reporter=list
npx playwright test project-summary-display project-detail-refresh --workers=2 --reporter=list
npx playwright test -c "$ISSUE10_STATIC/node.config.mjs" project-summary-display -g 'directory navigation' --reporter=list
```
在基线临时副本加入新测试，第一条命令的两项用例均在 Fluid 按钮检查处失败，原有尺寸和交互检查通过。替换后，开发服务回归 7/7，临时生产包定向 2/2。生产包构建与服务配置沿用本文的 `ISSUE10_STATIC` 步骤。
### 知识条目编辑复验

集成构建 `d984a949` 使用模拟书目核对分类、标题、正文三个字段。分类和标题由 [Fluid FormInput](../../web/frontend/src/pages/knowledge-management/index.jsx) 渲染，正文使用 [Fluid Textarea 和内容高度计算](../../web/frontend/src/pages/knowledge-management/KnowledgeBodyField.jsx)。Semi Form 继续管理字段状态和必填校验，Space 负责工具栏排列。

在临时生产目录使用本文的静态服务配置，执行 `npx playwright test knowledge-entry-fields knowledge-entry-body knowledge-catalog-filters --workers=2 --reporter=line`，8/8 通过。检查新增空值、已有值、字段顺序、必填提示、取消清除草稿、正文换行与 24 行高度上限，以及窄屏目录筛选。未提交有效表单或连接真实接口。
