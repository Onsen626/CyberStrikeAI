# #10：31 个页面的 Fluid 控件核查

本次盘点从注册表中的页面入口出发，递归读取页面内与跨页面的静态导入。表格列出 JSX 中出现的控件类型，空白栏表示没有找到对应的**直接调用**。自建组合栏包含当前文件定义及从其他页面文件导入且实际渲染的控件，用于定位人工核查对象；条件渲染、动态组件和共享组件内部不在静态扫描保证范围内。重新生成表格：`node web/frontend/scripts/ui-inventory.mjs`。


`DrawerSelect` 和 `DrawerFormSelect` 继续渲染 Semi 下拉框，仅接入共享抽屉的弹层位置，归入项目共享控件。

## 已替换或继承

- 检索详情的 JSON 标题采用 Fluid 副标题样式，保留折叠、复制及长行滚动。知识详情沿用原有 Markdown 解析和过滤规则。桌面与手机、浅色与深色的用例见 `fluid-document-text.spec.mjs`。
- 桌面和手机顶栏使用普通文本元素显示账户头像，保留原有首字符、24px 圆形外观及账户菜单的键盘操作。按钮间距保持 4px；手机布局保持原样。用例见 `account-avatar.spec.mjs`。

- 31 个入口继续共用应用外壳和主题。此条描述继承范围，不代表所有页面控件已替换。
- 共享 `StatusTag` 与 `SeverityTag` 使用官方 Fluid Badge。状态文字、未知值的原样显示、缺失值占位、严重等级编码和可读配色保持不变。
- 知识管理及检索历史：分类和编号显示改用 Fluid Badge。知识管理、检索历史、技能状态、资产概览、API 文档的刷新或重新加载控件改用 Fluid Button。保留现有读请求和回调。
- 技能管理保留 #7 的表单视觉迁移。知识管理保留 #8 的表格适配，桌面账户抽屉保留 #9 的适配。检索历史的不分页列表使用 Fluid Table；知识管理与检索历史的只读详情改用 Fluid Drawer，保留各自宽度和返回焦点。
- 共享 SectionCard 和 StatCard 采用官方 Fluid Card；可点击指标卡组合 Fluid Card 与 Fluid Button，保留键盘操作、原有导航回调、筛选选中状态和手机端排列。
- 上一批次改用 Fluid Table 渲染 11 处表格：技能列表和技能统计、最近资产、文件与附件、项目列表和关联对话、审计日志、存储分类，以及每日用量、按模型和最近用量。适配层保留数字列右对齐、现有排序顺序及服务端分页；技能统计等已完整加载的列表在浏览器内分页。项目列表与会话列表共用紧凑分页控件。
- 上一批次改用 Fluid Drawer 渲染 6 处抽屉入口：新建技能、技能详情及文件编辑、知识项新增和编辑、知识检索测试、创建文件夹、项目资料新增和编辑。保留原表单、保存调用与错误反馈；验证失败时知识项表单继续显示字段错误，不发送请求。
- 资产库和漏洞记录现使用 Fluid Table。表头复选框只切换当前页的可选行；部分选中时显示半选。选择回调保留其他页的选中标识，并返回已加载的完整选中记录。资产库独立的「选择全部筛选结果」保持原行为。两个表格在窄屏上横向滚动，分页及原有权限条件未变。
- 附件预览、资产详情、项目事实详情、审计详情和漏洞记录新增/编辑现使用 Fluid Drawer。四处预览保留原有遮罩和 Escape 行为；记录编辑保留表单校验、保存失败后的草稿及重试行为。现有下拉菜单在记录编辑抽屉内部渲染，避免被弹窗拦截点击；保存接口和表单数据未改。
- 已有资产与项目事实的编辑抽屉现使用 Fluid Drawer，原有下拉菜单在抽屉内渲染。保留表单数据、校验、遮罩规则、重试和关闭后的焦点；从各自详情进入编辑也有浏览器验证。
- API 文档页面的卡片通过共享 SectionCard 使用 Fluid Card；搜索、接口说明与现有表单行为不变。仪表盘刷新、资产概览的资料查看入口和检索历史的行内详情改用 Fluid Button。
- 项目事实列表改用 Fluid Table，保留现有读取和筛选接口、每页 20 条和行内操作；已加载的记录在浏览器内翻页。资产风险、状态、协议和标签清单改用 Fluid Badge，保留文字、标签折叠数量和端口显示。
- 生产包检查发现部分 Fluid 色值被 CSS 压缩器改写为无效的组合。浅色与深色色值现在直接读取现有的 `html[data-theme]`，沿用主题偏好和原色值。检查覆盖资产标签文字、底色和抽屉底色。
- 资产批量导入和合并抽屉改用 Fluid Drawer，导入预览改用 Fluid Table，仍只展示前 10 行。确认按钮沿用原有禁用条件；有效行校验、项目范围、合并主记录、请求内容和失败重试行为保持不变。
- 资产新增、项目绑定与解绑、资产批量编辑现使用 Fluid Drawer。现有下拉菜单仍在抽屉内打开，表单字段、权限判断、请求地址和提交数据未改。
- 项目事实新增在 `projects/fact-form.jsx` 使用 Fluid Drawer，与编辑共用抽屉。保留键名和摘要必填、标记为已确认时需要审核说明、失败后保留草稿及同一请求重试。分类与置信度菜单仍可操作。
- 无编辑和删除权限时，漏洞详情在 `vulnerabilities/DetailDrawer.jsx` 使用 Fluid Drawer。保留概览、证据、关联记录、报告下载、刷新与遮罩关闭；按 Escape 仍保持打开。带操作权限的详情继续使用原有抽屉，维持原有的嵌套弹窗。

资产列表、详情与批量删除使用 Fluid 确认弹窗。保留原有错误提示：删除失败后关闭确认弹窗、显示错误消息，选择范围保持原样，可从原入口重试。

## 资产库控件明细

| 入口或位置 | 组件和文件 | 已验证的行为或待核查内容 |
| --- | --- | --- |
| 资产库新增、项目内新增 | Fluid Drawer：`AssetEditorModal.jsx`；项目入口调用见 `projects/detail.jsx` | 空地址仍提示错误；保存失败保留输入和所属项目；保存期间禁止重复操作；取消或保存成功后返回入口按钮。项目内新增仍锁定所属项目。 |
| 所选资产的项目归属 | Fluid Drawer：`AssetProjectModal.jsx` | 未选择资产时入口不可用；绑定必须选择项目；解绑时禁用项目下拉菜单；保存失败后可用相同归属重试。 |
| 所选资产的批量编辑 | Fluid Drawer：`AssetBulkEditModal.jsx` | 空表单仍提示错误；仅发送填写的字段；失败后保留草稿；再次打开时清空上次的草稿，Escape 关闭后返回入口按钮。 |
| 资产详情、单条编辑、导入与合并 | Fluid Drawer：`AssetDetailDrawer.jsx`、`AssetEditorModal.jsx`、`AssetImportModal.jsx`、`AssetMergeModal.jsx` | 保留详情跳转、单条编辑重试、导入预览限制和合并主记录，见上文。 |
| 资产列表、导入预览与资产标签 | Fluid Table：`AssetTable.jsx`、`AssetImportModal.jsx`；Fluid Badge：`AssetBits.jsx` | 保留分页、选择、窄屏滚动、导入预览行数限制和标签显示，见上文。 |
| 页面卡片 | 通过 `asset-library/index.jsx` 的共享 `SectionCard` 继承 Fluid Card | 资产库首次加载及列表交互已纳入浏览器回归。 |
| 常用和高级筛选 | `AssetFilterBar.jsx`：Fluid Combobox、Select、Accordion、Input 和 Button | 模拟数据核对项目范围、关键词、自定义协议、清除条件、折叠计数、排序和重置。筛选后回到第一页并清除选择；重置保留项目范围。 |
| 表单、操作按钮和文件选择 | `asset-library/index.jsx` 及各抽屉仍有 Semi 控件和原生控件 | 资产编辑的页面标题、部门、业务系统、国家或地区、省份或州、城市和负责人采用 Fluid Input，保留原字段标识、预填、键盘顺序和取消焦点。见[资产普通文字字段测试](../../web/frontend/tests/asset-editor-text-fields.spec.mjs)。编辑表单的状态和重要性采用 Fluid Select。运行环境仍保留原组件：清空后重开菜单时，原控件会先高亮上次选项；候选缺少保留这一步的公开配置。见[键盘对照](../../web/frontend/tests/asset-editor-environment-keyboard.md)。标签输入保留原控件。Combobox 和文字框组合均有差异，涉及分隔符、失焦录入、输入法回车或芯片按键，见[标签行为对照](../../web/frontend/tests/asset-editor-tags.md)。其他字段和文件选择仍逐项核对。 |

资产详情抽屉的普通标题、来源说明和关联记录文字采用 Fluid 字号；保留空值、长文字换行和关闭后的焦点。见[只读详情测试](../../web/frontend/tests/asset-detail-readonly.spec.mjs)。底部关闭按钮采用 Fluid Button，保留 52 × 32 像素、键盘顺序和焦点返回；三条分隔线复用 `SectionSeparator`，保留原位置、尺寸和装饰用途。见[详情关闭测试](../../web/frontend/tests/asset-detail-footer.spec.mjs)。

筛选栏使用 sharp-dark 参考项目的官方 Base UI 组件。仅弹出菜单加入原项目的样式范围，继续使用现有主题。Base UI 的日期组件未引入；安装依赖时把旧版 `date-fns-tz@1.3.8` 使用的 `date-fns` 固定到 `2.30.0`，避免旧版日期控件加载失败。页面现有查询、权限和操作回调均未修改。

## 公共组件替换边界

| 公共组件 | 当前实现 | 保留的交互与说明 |
| --- | --- | --- |
| 加载占位 | Fluid Skeleton | 指标卡保留原有占位尺寸；Fluid 表格在首次读取时显示占位，刷新期间保留原来的行和选择，加载时禁用选择，系统减少动态效果时停用占位动画。 |
| 错误提示与重试 | Fluid Banner 和 BannerAction | 保留原来的错误文案和重试回调，错误继续向屏幕阅读器报告。 |
| 复制与 JSON 详情 | Fluid Button | 复制的内容、成功与失败提示不变。JSON 可折叠、可展开、不可编辑。 |
| 普通记录确认 | Fluid Dialog 外壳和 Button | 知识条目、检索日志、对话文件和项目记录可用。取消后焦点返回入口，提交期间禁用确认。知识条目删除失败后可以在弹窗内重试；资产删除、项目归档和项目对话解绑沿用原来的错误提示，关闭弹窗后可从原入口重试。详见[知识条目](../../web/frontend/tests/fluid-shared-feedback.spec.mjs)、[资产](../../web/frontend/tests/fluid-asset-delete.spec.mjs)和[项目解绑](../../web/frontend/tests/project-conversation-unbind.spec.mjs)用例。 |
| 只读工具统计表 | Fluid Table | 保留显示顺序和点击工具名筛选现有记录，只读取模拟数据验证。 |
| 表格分页 | Fluid Button、Select 与 Base UI Popover | 接入 `FluidDataTable`。保留省略页码菜单、按需跳页和每页条数切换。浏览器内分页保留原记录的位置；知识库等服务端分页由页面继续管理。旧 `DataTable` 和页面直接引用的分页器尚未替换。 |
| 全局短消息 | Fluid Banner | 三个共享提示函数保留原接口和 2、3、4 秒提示时长；多条消息依次排列，悬浮暂停，离开后重新计时。键盘关闭后返回原按钮，关闭详情抽屉后仍保持提示原有显示时间。 |
| 字段说明 | Fluid 文字样式和原生定义列表 | 标签与值具备各自的语义；桌面保留原列数，手机单列，空值及长文本保持可读。 |
| 其余旧表格、抽屉与操作确认 | 保留旧适配层 | 带特殊选择、嵌套弹窗或操作控制的调用继续沿用现有组件；逐页核对时可单独记录显示层的迁移范围。 |

## 未纳入已完成迁移

- 其他使用旧表格的页面还需分别核对，见下方清单。Fluid 表格已采用新的分页器；表头和行复选框采用官方 Fluid Base UI Checkbox。
- 带操作权限的漏洞详情和其他未列出的抽屉仍保留旧组件。扫描、复测、工具执行与代理编排的操作入口保持原状。
- 聊天内的人机审批卡片保留原实现，既有审批行为未修改。
- 既有状态标签有部分由页面直接渲染，可能包含关闭按钮或业务条件。工作流操作、权限、聊天输入及阅读位置未修改。
- 其余直接使用的 Semi 和自建控件列在下表。尚未逐项证明功能等效的部分保留，且不计入迁移完成。首次访问测试只验证使用模拟数据时能加载页面，不等同于全面交互验收。

## 公共组件逐项核对（#4、#6、#9、#10）

以 [父规格 #4](https://github.com/Onsen626/CyberStrikeAI/issues/4)、[主题与外壳 #6](https://github.com/Onsen626/CyberStrikeAI/issues/6)、[抽屉迁移 #9](https://github.com/Onsen626/CyberStrikeAI/issues/9)、[组件迁移 #10](https://github.com/Onsen626/CyberStrikeAI/issues/10) 现行条目为准。浏览器测试使用本机静态资源与模拟接口。手机导航的原分区和入口保持现状，不启动 #16 的布局设计。

| 范围 | 当前状态 | 需要验证或保留的理由 |
| --- | --- | --- |
| 顶栏主题、语言、账户菜单 | 已采用 Fluid Dropdown、MenuItem、Button | 键盘可打开及选择，返回触发按钮；阿拉伯语切换使 Semi 重新挂载外壳，语言提供器保留返回焦点的请求。保留深链接、主题偏好、账户菜单原动作及密码抽屉。 |
| 顶栏通知 | Fluid Button、Badge 与 Base UI Popover | 面板有自己的标题，键盘可打开并返回焦点。保留未读数、原标记请求与通知跳转；正式操作未运行。 |
| 桌面导航 | Fluid Accordion、Dropdown、Button 与 Hover Highlight | 保留四个分区、224 像素侧栏、64 像素图标栏和折叠菜单；悬浮时子菜单在触发按钮旁居中，短窗口内自动调整位置。保留现有路由和权限、键盘展开、选择与焦点返回。手机复用 Fluid 导航和 FluidDrawer，保留原菜单顺序及 264 像素宽度。中文面板靠左，阿拉伯语面板靠右。 |
| 全屏加载与路由状态 | 已采用 Fluid Skeleton 与文字样式 | 保留位置、403/404 文案和权限判断；系统要求减少动画时占位保持静止。 |
| 页面内只读加载 | 聊天历史、调用记录详情和审批日志详情共用 `InlineLoading` | 保留 20 像素指示图标、原容器间距及焦点；浏览器能识别一个加载状态，开启减少动态效果后停止旋转。见[加载提示对照](../../web/frontend/tests/readonly-inline-loading.md)。 |
| 仪表盘列表加载 | 四张摘要卡复用 `LoadingOverlay` 和一个页面加载状态 | 保留 32 像素居中图标、提示、刷新时旧记录的透明度、鼠标限制和键盘操作。启用减少动态效果后停止旋转。见[仪表盘加载对照](../../web/frontend/tests/dashboard-summary-loading.md)。 |
| 面包屑 | 已采用 Fluid Breadcrumb 和 Tooltip | 桌面工作台入口是真实链接；面包屑标注当前页面，手机仍只显示当前页面名称。 |
| 登录页 | Fluid Card、Input、Button、Banner，标题采用 Fluid 字重 | 桌面与手机、浅色与深色均验证了标题层级、提示文字、字号及手机隐藏的介绍区。保留 Semi 表单校验、浏览器自动填充和认证调用；请求未结束时禁用提交，手机布局保持原有分区。 |
| 公共标题区 | Fluid 标题与正文样式 | 保留操作排列、显示文字和测试入口；标题为一级标题，长文字能换行并留在标题区域内。 |
| 共享表格复选框 | Fluid Base UI Checkbox | 保留局部选中、仅选当前页、隐藏或禁用规则及选择与打开详情互不干扰。 |
| 公共表格与抽屉 | Fluid 适配已用于部分页面，旧适配仍存在 | 平台权限页的角色、用户和资源授权表格已采用 `FluidDataTable`，每页仍默认显示 20 条。其他使用点继续核对行点击、排序、选择、分页、嵌套弹窗、外部表单、遮罩和焦点；需要操作控制的页面保留既有操作路径。 |
| 账户密码表单 | 桌面和手机密码字段采用 Fluid Input | 保留必填与长度校验、两次密码一致性、提交期间禁用、失败后的草稿与重试。桌面和手机共用 FluidDrawer。手机使用原有字段标签和校验，保留三个输入框的位置及自动填充设置。取消或按 Escape 后，焦点返回账户菜单按钮。见[手机账户表单测试](../../web/frontend/tests/mobile-account-fields.spec.mjs)。 |
| 各页面直接调用的复选框、表单类控件及其他控件 | 待核对共享能力与页面调用 | 31 页首次访问与交互测试分别记录；需要逐项区分已迁移、待验证和有实际缺口。 |

### 普通记录仍使用的旧公共组件

以下记录来自对导入来源和实际调用的静态核查。已经迁移到 `useFluidConfirmation` 的调用已经排除。同一页面可以使用不同的确认弹窗，此处按具体调用区分。源码核对不代表人工验收。

| 组件 | 仍使用的位置（相对于 `web/frontend/src/pages`） | 需要保留的行为 |
| --- | --- | --- |
| 编辑抽屉 | `roles-management/role-editor-drawer.jsx` | 表单草稿、菜单和关闭后的焦点；权限判断保持原样。 |
| 确认弹窗：资料 | `vulnerabilities/index.jsx`、`projects/fact-graph.jsx` | 身份与权限、取消、批量选择范围、删除或解绑失败后的反馈；保留与执行操作耦合的旧入口。 |

聊天轮次删除与角色删除采用共享 Fluid 确认弹窗。保留权限、初始焦点、等待时的取消和 Escape、失败提示及成功后的原读取。手机窗口两侧各留 16 像素。批量删除保持原样。见[两处确认弹窗对照](../../web/frontend/tests/record-confirmation-migration.md)。

聊天列表行内删除采用 `ConfirmationPopover`，保留贴近删除按钮的浮动位置及原有 24 × 24 像素入口。提示文字作为弹窗的无障碍名称，键盘打开时聚焦取消按钮，手机触屏可关闭且不退出会话抽屉。见[会话行内确认对照](../../web/frontend/tests/chat-row-confirmation.md)。

会话分组使用带名称的原生列表，保留行距、顺序和当前对话的阅读位置。六行占位与设置分区共用 `SkeletonParagraph`，装饰线不计入会话记录，等待及失败时不显示「暂无数据」。空结果继续显示原提示。见[会话列表与加载状态对照](../../web/frontend/tests/chat-history-list.md)。

会话历史搜索复用 `SearchField`，项目筛选使用 Fluid Select。保留 350 毫秒的搜索延时、原有项目参数及 32 像素的控件高度。项目筛选和清除按钮有可访问名称；清除后焦点返回搜索框。见[会话筛选对照](../../web/frontend/tests/chat-sidebar-filters.md)。

会话侧栏刷新复用 `RefreshButton`，保留 24 × 24 像素尺寸、键盘焦点和等待读取时仍可再次触发的行为。请求完成前继续显示原会话列表；请求参数不变。见[刷新对照用例](../../web/frontend/tests/chat-sidebar-refresh.spec.mjs)。

会话重命名使用带名称的表单，复用 Fluid Input 和 Button。打开后焦点进入原名称字段，取消丢弃草稿，空白提交不发送请求，保存时去掉首尾空格。当前对话的地址和正文保持原状。见[重命名用例](../../web/frontend/tests/chat-sidebar-rename.spec.mjs)。

会话行内的重命名和置顶按钮复用 Fluid Button 与 Tooltip。保留 24 × 24 像素尺寸、原有键盘顺序、悬停提示及其无障碍描述，以及每次置顶或取消置顶只提交一次的行为。图标使用 Lucide。见[行内按钮对照](../../web/frontend/tests/chat-sidebar-row-actions.spec.mjs)。

侧栏新建、批量管理、取消和批量删除复用 Fluid Button，保留浅色、深色的文字颜色和原有尺寸。新建按钮的可访问名称只包含可见文字；批量管理按钮报告展开状态，并关联选择区域。权限、只选择当前页以及取消后清除选择的规则保持原样。见[侧栏按钮对照](../../web/frontend/tests/chat-sidebar-toolbar.spec.mjs)。

侧栏标题、最近对话计数、选择计数和空提示使用共享 Fluid 字号。标题可以通过浏览器的标题语义定位。读取成功且为空时，提示集中在一个状态区域；读取失败时只显示错误和重试入口。默认分组保留「暂无历史对话」及「暂无数据」，项目筛选没有可显示的分组时只显示前一条。详见[会话列表与空状态](../../web/frontend/tests/chat-history-list.spec.mjs)。

手机会话列表复用 FluidDrawer，保留 300 像素宽度和 68 像素标题栏，按语言方向从对应一侧打开。打开时焦点保留在原按钮，Escape 保持原行为，点击遮罩或关闭按钮退出。选中会话继续打开原来对应的历史记录。抽屉和关闭按钮均有可访问名称。详见[手机会话抽屉对照](../../web/frontend/tests/chat-history-drawer.spec.mjs)。

会话列表复用 Fluid Checkbox 和 `CompactPagination`。全选仅作用于当前页，部分选中报告半选；换页继续使用原 20 条读取和选择重置规则。长列表也为底部分页保留 32 像素操作高度。见[会话选择与紧凑分页对照](../../web/frontend/tests/chat-sidebar-selection-pager.md)。

项目事实列表的「废弃」复用 `ConfirmationPopover`。保留 52 × 24 像素按钮、只读禁用、失败提示、列表刷新以及隐藏已废弃记录的规则。两处行内确认均保留浮动位置，页面源码中已无直接引用 Semi `Popconfirm` 的位置。见[项目事实行内确认对照](../../web/frontend/tests/project-fact-confirmation.md)。

项目对话解除绑定采用共享 Fluid 确认弹窗；同一页面的其他操作保留原实现。取消后焦点返回原按钮；模拟解绑失败时保留讨论记录，成功时刷新列表。

平台角色、用户及资源授权表单采用 Fluid Drawer，表单菜单在所属抽屉内显示。三个宽度的隔离对照覆盖菜单点击、草稿、键盘、取消与焦点；详见[抽屉验证范围](../../web/frontend/tests/rbac-drawer-display/README.md)。

知识列表的查看、编辑和删除采用 Fluid Button，保留行内尺寸、键盘顺序及只读权限。设置分区共用 Fluid 权限提示和加载占位；加载状态向读屏软件播报一次，装饰行不参与播报。

检索历史的会话编号和条数筛选使用 Fluid Input，行内删除使用 Fluid Button。清空会话编号后，查询省略该参数；条数维持 1 至 500 的限制，空值回到 50。

平台管理发布包已在完整页面使用模拟数据验证角色、用户、资源授权三个入口及五个菜单。取消后焦点返回入口。三项用例各运行两次，全部通过，全程只读取记录。

公共表单的单行与多行文本字段均关联各自可见的错误提示。修正其中一个字段时，另一个字段的错误提示仍然有效；两个字段均修正后，过期的关联和提示全部清除。用例 `fluid-field-errors.spec.mjs` 在开发环境和生产包各通过 1 项，使用模拟记录且没有写入。

知识目录的搜索框与分类选择框分别采用 Fluid Input 和 Select，保留 220 和 180 像素的宽度；修改或清除条件均从第一页重新读取目录。

Base UI 运行依赖的许可文本随生产包发布，路径为 `/static/app/licenses/Fluid-Base-notices.txt`。本地 Node 测试读取锁定版本和已安装包中的许可文件，逐项核对生产包。

知识新增与编辑抽屉的分类和标题采用 Fluid FormInput。正文采用 Fluid Textarea，保留原字段绑定和必填规则，按内容及宽度变化调整到 10～24 行（210～490 像素）。既有内容在手机上折行，恢复桌面宽度后缩回相应高度。详见[原控件及候选的测量](../../web/frontend/tests/knowledge-entry-fields.md)和[正文回归测试](../../web/frontend/tests/knowledge-entry-body.spec.mjs)。

设置外观沿用三个同时可见的横向主题单选项，使用官方 Fluid RadioGroup；语言采用 Fluid Select，当前主题采用 Badge。测试覆盖一次点击、方向键、系统主题变化、刷新记忆以及阿拉伯语的文字方向与焦点。

检索历史页面已移除直接使用的 Semi 控件。长检索文字可换行，语句和行内按钮均可打开详情，关闭后焦点返回原入口；会话编号仅在文字实际被截断时显示完整提示。见 `retrieval-history-display.spec.mjs`。

检索历史和技能统计共用 `RefreshButton` 的原有外观，保留 76 × 32 像素尺寸、浅深配色和焦点轮廓。等待读取期间，按钮保持键盘焦点，Enter 和空格仍可刷新，鼠标点击不重复读取。见[检索历史行为测试](../../web/frontend/tests/retrieval-history-display.spec.mjs)与[共享外观对照](../../web/frontend/tests/refresh-appearance.md)。

`FluidDataTable` 的刷新入口复用同一组件。项目关联对话的浏览器用例验证了刷新期间保留原行和键盘焦点，Enter 和空格各发送一次读取，鼠标不重复读取；路由、查询参数和分页规则保持原状。见[项目关联对话测试](../../web/frontend/tests/project-conversation-display.spec.mjs)。

项目详情概要复用 `RefreshButton` 的纯图标模式。保留原尺寸、焦点和资料、统计的两次读取；等待时仍可用键盘刷新。见[项目详情刷新对照](../../web/frontend/tests/project-detail-refresh.md)。

项目详情的四个页签复用 `UnderlinedTabs` 与 `TabsPanel`。保留方向键只移动焦点、原查询参数和只按需读取当前页签内容；内容区通过可访问名称与页签关联。见[项目详情页签对照](../../web/frontend/tests/project-detail-tabs.md)。

普通项目目录的搜索和状态筛选采用 Fluid Input 和 Select。分页与会话列表共用 `CompactPagination`，两个按钮和只读页码保持原尺寸；首尾页禁用相应按钮，项目目录只有一页时仍显示 1/1。保留 250 毫秒的搜索延迟、每页十条、本地筛选及原有项目深链接。

项目新建与编辑表单的名称与说明采用 Fluid Input 和 Textarea。保留字段 ID、名称 120 字限制、四行说明、字符计数与超限草稿。说明字段的无障碍描述包含填写提示和当前字符计数；名称和说明仍各自保留原有校验规则。从正式项目目录打开表单后取消会返回原按钮，重新打开显示保存的记录，见[项目目录表单测试](../../web/frontend/tests/project-list-form-a11y.spec.mjs)。

附件列表的三个文本筛选和两个菜单采用 Fluid 控件，保留即时筛选、文件名 300 毫秒延迟、清空、分页重置与文件夹模式。使用模拟书籍附件元数据验证，未打开真实文件。

平台角色、用户及资源授权列表的八个新建、编辑和删除入口采用 Fluid Button，列表标签采用 Fluid Badge。新建按钮保持 32 像素高，编辑按钮为 76 × 24 像素，删除按钮为 24 × 24 像素。确认弹窗采用共享 Fluid Dialog。完整页面使用模拟数据验证权限差异、标题、取消和返回焦点，未确认任何管理操作。

普通项目目录的新建、编辑、归档、恢复和删除按钮采用 Fluid Button，状态与置顶使用 Fluid Badge。刷新按钮采用 Fluid Button 和独立加载图标，保持 76×32 像素；加载期间再次点击不会重复发送请求，使用键盘仍可聚焦和刷新。普通附件预览复用加载占位和文字样式，保留文本、图片及二进制提示的排列；下载入口保持原状。

## 本地验证口径

- 知识列表的编辑与删除图标：读屏名称随中文、英文、俄语和阿拉伯语切换。原有删除名称正确，本次补充编辑名称。名称和公共反馈的定向用例在开发环境与生产包各通过 5 项。

- 公共文档和顶栏账户：开发环境 12/12 项、生产包 12/12 项定向检查通过。两次生产构建的文件内容一致。

生产包由本地静态文件服务提供，浏览器中的业务请求全部由测试夹具模拟。

在提交 `937b911b` 的生产包中，公共卡片、字段说明、文档文字、登录页文字、设置外观和错误反馈合计 28 项回归通过。此次检查覆盖模拟页面的指定交互，四个重点页面的人工验收另行记录。

| 发布包中实际检查的位置 | 可复现的界面用例 |
| --- | --- |
| 登录页、设置外观 | [登录标题与文字](../../web/frontend/tests/fluid-login-typography.spec.mjs)、[主题与语言](../../web/frontend/tests/fluid-appearance.spec.mjs) |
| 仪表盘、资产概览、检索历史的卡片 | [卡片表面与不分页列表](../../web/frontend/tests/fluid-section-card.spec.mjs)、[卡片文字和占位](../../web/frontend/tests/fluid-card-typography.spec.mjs) |
| 检索记录的字段与知识文档 | [字段与值](../../web/frontend/tests/fluid-key-value.spec.mjs)、[JSON 与 Markdown](../../web/frontend/tests/fluid-document-text.spec.mjs) |
| 检索历史和知识目录的错误与确认 | [列表读取重试、复制、确认和取消](../../web/frontend/tests/fluid-shared-feedback.spec.mjs) |


- 资产批量导入与合并：替换前 3 项基线检查通过。替换后生产包 80/80 项、开发服务器 9 项定向检查通过，覆盖无有效行时禁用确认、项目范围限制、保存期间防止重复提交、主记录选择、失败重试、窄屏预览和取消后返回焦点。
- 资产新增、项目归属与批量编辑：替换前 4/4 项基线检查通过。替换后开发服务器 11/11 项定向检查、生产包 84/84 项回归通过，包含 31 页首次访问和静态资源加载。Node 4/4、Go 页面入口检查通过，两次构建输出逐一比对一致。
- 项目事实新增与只读漏洞详情：替换前 4/4 项基线检查通过。替换后开发服务器 10/10 项定向检查、生产包 88/88 项回归通过，包含 31 页首次访问。验证了审核说明校验、草稿重试、关联记录切换、模拟报告下载及 390 像素宽度下的显示。带操作权限的详情仅核对入口仍在，未触发操作。Node 4/4、Go 页面入口检查通过，两次构建输出逐一比对一致。

- 资产库筛选栏：旧界面 2/2 项基线检查通过；替换后开发服务器 6/6 项、生产包 40/40 项通过，包含 31 页首次访问、桌面和窄屏布局、深色菜单、项目切换以及分页和选择重置。Node 4/4 项和 Go 页面入口检查通过，两次生产构建输出一致。其余表单、按钮及文件选择继续按上表核查。

- 公共组件：替换前 7/7 项基线检查通过。替换后开发服务器 10/10 项、生产包 48/48 项通过，包含 31 页首次访问。检查覆盖错误重试、JSON 折叠与复制、确认弹窗取消后的焦点和失败后重试、表格加载和刷新状态、客户端与服务端分页。Node 4/4 项和 Go 页面入口检查通过，两次生产构建输出一致。

- 顶栏三个菜单：新键盘用例在旧实现中分别复现了方向键打开和聚焦选项的缺口；采用 Fluid 后，开发服务器 8/8 项、生产包 39/39 项通过，包含 31 页首次访问。检查覆盖主题刷新记忆、阿拉伯语方向切换及焦点返回、密码抽屉提交、桌面和手机下的深链接与弹层、受限账号访问。Node 4/4 项和 Go 页面入口通过，双构建文件一致。

- 公共外壳补充：旧界面的通知键盘焦点、加载状态、导航悬停和可访问工作台链接均有失败用例。合并后开发服务器 13/13 项，另有 1/1 项图标回归通过；生产包 50/50 项通过，包含 31 页首次访问。覆盖通知弹层、状态提示、面包屑、两种窗口尺寸的图标、桌面图标栏以及受限账号的页面显示。Node 和 Go 页面入口通过，两次构建文件一致。

- 登录、公共标题、字段说明及表格选择：本地开发服务器 19 项通过，生产包 58/58 项通过（含 31 页首次访问）。覆盖模拟登录的校验与单次提交、桌面和手机标题及字段说明换行、表格半选和禁用、每页条数及权限。Node 和 Go 页面入口通过，两次构建文件一致。

- 公共分页、短消息、账户字段、桌面侧栏按钮和平台权限表格：本地开发服务器 25/25 项、生产包 65/65 项通过（含 31 页首次访问）。覆盖省略页码与跳页、服务端分页切换条数后回首页、知识详情复制提示的时长和焦点、模拟密码提交、侧栏折叠和三个平台只读表格。Node 4/4 项与 Go 页面入口通过，两次构建文件一致。

- 桌面导航菜单：新增导航用例在旧实现上复现了当前页面缺少可访问标记。接入后，生产包 76/76 项通过（含 31 页首次访问）。核对了 224 / 64 像素宽度、刷新记忆、悬浮切换子菜单、长文字和短窗口、键盘选择、受限账号与原有手机导航。Node 4/4 项与 Go 页面入口通过，两次构建文件一致。

#10 尚未达到全部适用控件已替换的条件；远端 CI 和人工验收待执行。

项目设置的归档、恢复与删除共用 Fluid 确认弹窗。模拟归档提交期间，确认按钮保持禁用；取消归档或删除后，焦点返回原按钮且没有写入请求。开发环境 3 项、生产包 7 项定向测试通过。补充的 7 项隔离用例已验证归档、恢复及删除的成功与失败反馈、请求内容、手机取消后的焦点和权限差异。

公共卡片说明采用 Fluid CardDescription，指标标签使用本地 Inter Variable。浅深主题均保留 12 像素字号、20 像素行高和原有颜色。卡片文字与项目设置补充用例在开发环境合计通过 11 项；另有 17 项生产包定向检查通过。

审计日志的开始和结束时间保留现有控件。补充实测：只换 Fluid 触发输入可保留日期和时间面板，但缺少原独立清除入口，且依赖类型未声明的参数，见[已安装接口对照](../../web/frontend/tests/audit-dates/README.md#已安装接口补充核对集成基线-98d5404e)。当前官方 Fluid DatePicker 的时间解析函数接受分钟，输入含秒的 `23:59:59` 时返回 `null`。现有控件按秒生成查询边界，3 项 Chrome 用例各运行两次，6 次通过。另在中文、英文、俄文及阿拉伯语界面比较了 Fluid Input 与官方 Calendar 的组合：该组合可以保留秒数，但缺少供鼠标分别选择小时、分钟和秒的三列选项。补充对照显示，加入三列 ScrollArea 后可直接选择时分秒，但组合缺少原有的一次跨年按钮。输入无效闰日时，使用浏览器 Date 解析的示例也会提交不同的日期。原页面 9 项、组合对照 8 项均已在集成分支复验。保留现有时间选择器。验证使用桌面 Chrome，手机系统键盘未测试。详见[审计时间筛选验证记录](../../web/frontend/tests/audit-dates/README.md)。

## 近期页面验证

资料目录的详情与删除入口使用 Fluid Button，长说明仅在实际截断时显示提示。删除确认使用公共 Fluid 弹窗的资料目录模式：等待期间仍可取消，失败后可以重试。其他页面沿用默认模式，等待期间禁止取消，失败后显示错误提示。见 [对照结果](../../web/frontend/tests/skill-document-row-actions.md)。

资产详情的服务信息和标签组使用普通文字、Fluid Badge 与 Tooltip。六个标签之后显示剩余数量。公共抽屉将提示框放在抽屉内部：桌面及手机测试除检查提示文字外，还确认标签提示中心能被鼠标命中，避免提示藏在遮罩下。见 [标签组用例](../../web/frontend/tests/asset-label-groups.spec.mjs)。

设置页组合 Base UI Tabs 和 Fluid 溢出菜单，保留七个分区、桌面纵向方向键、手机滚动、从右向左排版、首次读取、已访问面板和历史行为。见[设置页签对照](../../web/frontend/tests/settings-tab-navigation.md)。

平台三个资料列表采用 [Fluid Tabs](../../web/frontend/src/components/fluid/vendor/base/SOURCE.tabs.json)，切换后各自保留页码。用键盘切换时不会重复读取记录，见 [页签验证](../../web/frontend/tests/rbac-list-tabs.spec.mjs)。本地适配的 Tabs、Checkbox 和 RadioGroup 均有独立的源码摘要检查。

附件页工具栏及预览页脚采用 Fluid 按钮；刷新复用 `RefreshButton`。只读账号的上传入口保持禁用。测试核对显示、焦点、尺寸和刷新请求，未激活上传、导出和下载，见 [附件页头用例](../../web/frontend/tests/chat-files-header-buttons.spec.mjs)。

#9 的桌面账户抽屉在本地发布包分别通过浅色和深色测试。两次都从页头进入，核对主题底色和 420 像素宽度；在模拟保存等待期间点击背景，抽屉保持打开。完成后只收到一次提交，焦点回到账户菜单。见 [桌面抽屉用例](../../web/frontend/tests/fluid-drawer.spec.mjs)。

技能文档目录、知识目录和检索记录的搜索输入共用 [SearchField](../../web/frontend/src/components/fluid/forms/SearchField.jsx)，原页面继续决定何时查询和如何翻页。三个输入分别占用 280、220 和 260 像素；[普通文档目录测试](../../web/frontend/tests/skill-document-search.spec.mjs)验证了从第二页输入关键词、返回首页和键盘清除。

项目列表与设置中的存储状态使用同一个 [RefreshButton](../../web/frontend/src/components/fluid/RefreshButton.jsx)。读取期间再次点击不重复请求；原按钮仍可获得键盘焦点，按 Enter 或空格仍能刷新。存储首次读取失败后重试普通 GET；手动刷新失败时保留已有数据和错误说明，见 [存储刷新用例](../../web/frontend/tests/storage-status-refresh.spec.mjs)。

附件表的两种显示方式共用同一组行按钮。使用模拟书目检查进入和返回目录、路径导航、预览与焦点；复制、下载与删除保留原回调，未以此声称已经验证实际文件操作。见 [附件行与目录](../../web/frontend/tests/chat-files-row-navigation.spec.mjs)。

#7 的[技能资料表单测试](../../web/frontend/tests/fluid-skills.spec.mjs)在此次本地发布包通过 4 项：无效目录名未提交，模拟保存失败后保留草稿，重试只提交一次；取消后再次打开为空，键盘可选择普通 Markdown 文件，只读账号没有保存入口。测试使用示例说明文档和模拟接口。人工验收仍待执行。

存储分类表的类别、数量和目录提示复用 Fluid 文字及 Tooltip。长目录在表内完整换行，鼠标悬停和键盘聚焦也能查看完整路径。只读磁盘使用量采用带名称和容量说明的原生 progress；保留百分数和 85% 的提示颜色，无数据时隐藏。测试只读取模拟书目档案，见 [分类表](../../web/frontend/tests/storage-category-display.spec.mjs)和[进度指示](../../web/frontend/tests/storage-disk-gauge.spec.mjs)。

知识目录的受控分页用例已直接打开正式页面，未再加载开发夹具。它检查键盘选择第 9998 页后的读取偏移量，以及每页条数改为 50 后回到首页。复现命令和模拟书目总数见 [发布包分页验证](../../web/frontend/tests/catalog-pagination/README.md)。

在 `e829651a` 上，知识表格、分页、桌面账户抽屉和应用主题的 12 项开发环境测试通过。本地发布包的 6 项完整页面测试通过，覆盖知识目录的总数与换页、刷新与空结果、账户表单在等待期间只提交一次模拟请求、两种尺寸的主题和受限导航。需要动态载入测试组件的用例只算作开发环境证据。

平台角色、用户和资源授权三个列表改用局部样式控制文字、标签及按钮的排列。页头刷新仍各读取一次角色、用户、资源授权和元数据；模拟测试验证了 76×32 像素按钮、键盘顺序和窄屏换行，见 [平台记录布局](../../web/frontend/tests/rbac-record-layout.spec.mjs)。

附件页的新建文件夹入口和名称字段采用 Fluid Button 与 Input。只读账号的入口保持禁用；六类无效名称保留原提示，取消后清除草稿并返回原按钮，见 [文件夹名称验证](../../web/frontend/tests/chat-files-folder-field.spec.mjs)。

附件列表和目录中的文件名采用 Fluid Button，保留原路径标题、换行及预览关闭后的焦点。测试只打开固定的模拟文本，见 [文件名预览入口](../../web/frontend/tests/chat-files-preview-name.spec.mjs)。

附件会话标题与检索记录会话编号共用 `OverflowText`，根据文字实际占用的宽度决定是否显示完整提示；列宽恢复后关闭提示。两个页面保留各自的字体、提示框宽度及鼠标悬停规则。见 [附件标题](../../web/frontend/tests/chat-files-title.spec.mjs)和[检索列表](../../web/frontend/tests/retrieval-history-display.spec.mjs)。

附件列表的来源标签使用 Fluid Badge，保留未知来源和空值的显示规则；列表条数沿用原有计算。浅色和深色用例核对四字标签的 64×20 像素尺寸、12 像素字号以及模拟记录总数，见 [附件列表标签](../../web/frontend/tests/attachment-list-labels.spec.mjs)。

审计表格和只读详情使用 Fluid 标签及普通文字显示结果、类别、级别和保留天数。浅色与深色主题的模拟记录测试见 `web/frontend/tests/audit-badges/display.spec.mjs`。发布包的设置页面也验证了浅色和深色主题、打开详情及键盘关闭，见 `web/frontend/tests/audit-static-entry/README.md`。类别、操作、结果和查询文字使用 Fluid 控件；编辑草稿时不发起筛选请求，点击筛选才应用条件。刷新使用共享 RefreshButton。[审计筛选用例](../../web/frontend/tests/audit-filter-controls.spec.mjs)覆盖键盘、从右向左排版、分页和重置。审计消息和资源编号使用 Fluid Tooltip，保留完整值、换行与原有悬停位置，见[审计提示测试](../../web/frontend/tests/audit-table-tooltips.spec.mjs)。日期筛选和导出保持原状。

用量统计的三个摘要标签、列表文字和会话编号已采用 Fluid Badge 及页面文字样式；[只读展示用例](../../web/frontend/tests/usage-stat-display.spec.mjs)覆盖桌面和手机的颜色、间距、空值和删节。用量统计的时间范围、记录条数、项目输入和刷新按钮使用 Fluid 控件。会话选择组合使用 Fluid Input 和 Base UI Combobox，保留展开和输入时获取候选项的时机。键盘选择、清除及权限检查见 [远程候选测试](../../web/frontend/tests/usage-remote-picker.spec.mjs)。范围切换、权限与分页的测试见 `web/frontend/tests/fluid-usage-filters.spec.mjs`。

项目目录为空时，创建按钮保留 122×32 像素的尺寸。可写账号使用键盘打开表单，取消后焦点返回；只读账号仍会看到禁用的按钮及权限说明。见 [项目空目录](../../web/frontend/tests/project-empty-catalog.spec.mjs)。

知识目录的新增知识按钮保留 104×32 像素的尺寸及原有权限判断，目录行在缺少标题时仍显示文件路径。见 [知识目录入口](../../web/frontend/tests/knowledge-catalog-entry.spec.mjs)。

资产列表中的行内按钮使用 Fluid Button。桌面和手机测试核对按钮尺寸（52 × 24 像素）、窄屏横向滚动、行选择、键盘顺序和关闭详情后的焦点。见[资产列表测试](../../web/frontend/tests/asset-table-display.spec.mjs)。

普通 Markdown 文件目录使用原生列表和 Fluid Button，保留滚动区域、文件顺序和键盘选择。只读账号可以查看模拟书目正文；目录为空或读取失败时显示原有提示。见[文件目录测试](../../web/frontend/tests/skill-document-file-list.spec.mjs)。

知识目录、平台角色和用户列表使用共享的行内操作组 `RecordActions`。按钮间距为 8 像素，组名沿用当前语言的“操作”。平台三个列表的删除图标沿用“删除”的四种语言翻译。见[知识目录行内操作](../../web/frontend/tests/knowledge-row-buttons.spec.mjs)和[平台列表](../../web/frontend/tests/rbac-record-layout.spec.mjs)。

资产所属项目表单使用 Fluid 说明文字和错误提示；项目选择器使用 Fluid Combobox。抽屉内部的选择菜单挂在同一抽屉内，桌面和手机均可点击；抽屉外的选择器保留原有菜单位置。回车和向下方向键均可打开菜单，支持直接键入、清除和按回车选择。[开关的官方示例](https://github.com/mickadesign/fluid-functionalism/blob/6c7bfa596c272fdbacf49bb9bda64d6c5b22ad2f/registry/base/switch.tsx)使用 Base UI 的 `Switch.Root` 和 `Switch.Thumb`。本页采用相同的两个基础组件，将可点击区域限定在原有的 26 × 16 像素内；点击旁边的说明或按回车保持状态，按空格切换。屏幕阅读器读取可见的“解除项目绑定”作为开关名称。官方示例源码 SHA-256：`b3a3c6cee36c225d6545cca68672bb58fc1206f3fd0c213a5b4cf9dbc4252caa`（2026-12-04 核对）。见[资产所属项目测试](../../web/frontend/tests/asset-project-picker.spec.mjs)。

资产批量编辑的状态、环境和重要性复用列表筛选栏的 `AssetChoice`。下拉菜单显示在所属抽屉内，三项均可选择与清除，按 Escape 保留原先关闭抽屉并返回入口的行为。五个文本字段使用 Fluid Input，保留字段顺序、草稿和空表单提示。见[选择器](../../web/frontend/tests/asset-bulk-choices.spec.mjs)和[文本字段](../../web/frontend/tests/asset-bulk-text-fields.spec.mjs)。

平台角色名称与说明沿用原有字段 ID 和校验规则，输入框使用 Fluid Input，见[角色资料表单](../../web/frontend/tests/rbac-role-text-fields.spec.mjs)。项目置顶草稿使用 40 × 24 像素的开关，资产归属使用 26 × 16 像素的开关；二者共用 `RecordSwitch`，项目只读时禁用。见[项目置顶测试](../../web/frontend/tests/project-pin-switch.spec.mjs)。

手机顶栏的导航按钮和侧栏品牌按钮使用 Fluid Button，抽屉内部复用 Fluid 导航。保留 264 像素侧栏、四个分区、权限、文字方向、触屏滚动与回车选择。见[菜单内层测试](../../web/frontend/tests/mobile-nav-menu.spec.mjs)、[手机导航](../../web/frontend/tests/mobile-nav-buttons.spec.mjs)和[账户字段](../../web/frontend/tests/mobile-account-fields.spec.mjs)。

API 只读详情的参数、请求体和响应使用 Fluid Tabs；切换后保留阅读位置和各面板的展开状态。见[只读详情页签测试](../../web/frontend/tests/api-readonly-tabs.spec.mjs)。

项目设置的名称和说明使用 Fluid 输入控件；保留草稿、三行说明、4000 字计数和只读禁用，新增可访问名称。见[设置字段测试](../../web/frontend/tests/project-settings-text.spec.mjs)。

项目设置、资产详情和接口文档共用 `SectionSeparator`，由 Fluid `FieldSeparator` 显示线条，保留各处原有尺寸和用途。见[分隔线对照](../../web/frontend/tests/section-separator.md)。项目设置的状态下拉框因首次打开及取消后重新打开的键盘高亮差异保留 Semi；补充了读屏标签和对照用例。见[状态与分隔线对照](../../web/frontend/tests/project-settings-status.md)。

项目对话列表的标题、时间、编号和总数复用 Fluid 字号和 Badge；链接、权限、分页和回调保留。见[只读列表对照](../../web/frontend/tests/project-conversation-display.md)。

项目详情的标题保留原标题层级，说明与更新时间使用 Fluid 字号，置顶和状态采用 Fluid Badge。保留换行、说明区域高度、颜色和缺少说明时的提示；未改项目资料请求。见[概要展示测试](../../web/frontend/tests/project-summary-display.spec.mjs)。

技能统计的资料名称和失败次数使用 Fluid 字号，保留加粗、危险色和空值。见[只读统计测试](../../web/frontend/tests/skill-stats-text.spec.mjs)。

技能统计的页头复用共享刷新按钮，保留原 76 × 32 像素尺寸、等待读取期间的键盘触发和焦点。角色目录的搜索框复用 Fluid SearchField，FluidDataTable 保留记录区间、空结果隐藏分页、行内操作和窄屏横向滚动。MCP 监控的页头刷新保留原按钮，减少动画偏好和读屏名称的差异已有对照。见[技能统计](../../web/frontend/tests/skill-stats-refresh.md)、[角色目录](../../web/frontend/tests/roles-catalog-display.md)和[MCP 监控](../../web/frontend/tests/mcp-monitor-header-refresh.md)。

智能体目录的四种本地筛选条件共用 Fluid 搜索框，保留大小写规则和清空后的焦点；320 像素视口中输入框仍在工具栏内。MCP 记录复用同一搜索框，保持 350 毫秒延时和分页参数，状态选择器因键盘查询差异保留原样。角色目录的「默认」「已停用」「关闭自动」标签采用 Fluid Badge，说明采用共享字号和截断提示。仪表盘最近项目采用语义列表、Fluid 名称按钮和字号，保留换行、顺序及键盘导航。见[智能体目录](../../web/frontend/tests/agent-catalog-search.spec.mjs)、[MCP 筛选](../../web/frontend/tests/mcp-monitor-record-filters.md)、[角色目录](../../web/frontend/tests/roles-catalog-display.md)和[最近项目](../../web/frontend/tests/dashboard-recent-projects.md)。

智能体目录的只读详情复用 FluidDrawer：桌面保持 720 像素，窄屏贴合视口，无确认页脚。关闭按钮使用公共中文读屏名称；保留 Escape、桌面点击遮罩关闭、焦点返回和默认折叠的原始内容。编辑抽屉保持原样。见[只读详情测试](../../web/frontend/tests/agent-catalog-detail.spec.mjs)。

智能体目录的 FluidDataTable 启用记录区间与空结果隐藏分页。公共组件分别以 `pagination.showRange` 和 `pagination.hideOnEmpty` 保存已有分页规则，并支持调用方保留原有表格角色。验证包括 20 条每页、末页区间、修改每页条数后保留原首条记录、空结果、Tab 顺序，以及 390 像素下的表格内横向滚动。见[目录表格对照](../../web/frontend/tests/agent-catalog-table.spec.mjs)。

角色说明、检索历史和附件的截断提示使用共享 OverflowText。提示展开时保留 `tooltip` 语义及描述关联，关闭后恢复焦点顺序。MCP 排行的非零拦截数量采用 Fluid 标签，失败数保留原色数字。见[截断提示回归](../../web/frontend/tests/overflow-text-tooltip.spec.mjs)和[排行对照](../../web/frontend/tests/mcp-monitor-rank-display.md)。

仪表盘调用排行与最近项目共用语义列表和空状态样式，名称、次数与成功率使用 Fluid 字号，保留顺序、截断和零值。MCP 监控记录列表使用 FluidDataTable 和 Fluid 状态标签，保留未知值、跨页选择、窄屏横向滚动和调整每页条数后的记录位置。表格沿用原刷新按钮。详情的状态标签保持原样。见[记录表格对照](../../web/frontend/tests/mcp-monitor-table.md)。见[调用排行对照](../../web/frontend/tests/dashboard-top-tools.md)和[列表标签对照](../../web/frontend/tests/mcp-monitor-list-badges.md)。

仪表盘近期事实与漏洞记录复用语义列表及 Fluid 按钮和字号，保留原顺序、换行、空结果、加载和读取失败提示。浏览器用例拦截导航，只核对原目标地址。见[近期记录对照](../../web/frontend/tests/dashboard-recent-records.md)。

审批日志的决策列使用 Fluid 标签，保留已有中文文字、未知状态、读屏名称、尺寸和颜色。此次只核对列表显示，详情、审批流程、权限和请求均未更改。见[决策标签对照](../../web/frontend/tests/hitl-log-decision-badges.md)。

工作流的待审批运行列表复用 FluidDataTable，保留记录区间、空结果、固定列宽、横向滚动和运行详情入口。该调用启用公共 `pagination.resetOnDataChange`，保留每 15 秒自动读取、收到新列表后返回第一页的旧行为。其他调用方继续沿用各自的刷新规则。见[运行列表测试](../../web/frontend/tests/workflow-run-list.spec.mjs)。

工作流普通目录也复用 FluidDataTable。筛选和刷新后，保留返回第一页并恢复默认每页条数的行为；普通目录显式启用 `pagination.resetPageSizeOnDataChange`，运行列表和其他调用继续保持自己的分页规则。见[普通目录对照](../../web/frontend/tests/workflow-catalog-table.md)。

任务队列和审批日志使用 FluidDataTable 的服务端分页，显式设置 `pagination.preserveFirstRecord`。队列从第三页每页 10 条切到每页 20 条时读取第 2 页，第 21 条仍可见；日志从第四页每页 20 条切到每页 50 条时只读取第 2 页，第 61 条仍可见。两页保留固定列宽、空结果、原状态文字和只读限制；队列标题列的夹具舍入宽度相差 1 像素。见[队列表格测试](../../web/frontend/tests/task-queue-table.spec.mjs)和[日志分页对照](../../web/frontend/tests/hitl-log-table.md)。

执行中任务复用 FluidDataTable，在页面内分页；手动和定时刷新继续使用原有读取函数。收到新列表后返回首页，并恢复每页 10 条。保留原记录区间、空数据文案、窄屏滚动、未知状态与对话按钮的键盘顺序。见[只读表格测试](../../web/frontend/tests/live-tasks-table.spec.mjs)。

工作流与任务管理复用带下划线的 Fluid 页签，保留原尺寸、手动选择、深链接及进入或离开运行列表时的读取规则。任务管理的页签与当前记录表格关联，返回队列时保留搜索与分页。见[工作流页签](../../web/frontend/tests/workflow-tabs.md)和[任务管理页签](../../web/frontend/tests/task-tabs.spec.mjs)。

工作流详情复用 FluidDrawer 和无分页的 FluidDataTable。保留节点、连线、原始 JSON、空结果、长名称的表格内横向滚动及关闭焦点；表格以「节点属性」命名。见[工作流详情对照](../../web/frontend/tests/workflow-detail-drawer.md)。

工作流运行详情复用 FluidDrawer；其节点执行记录和回放使用共享 RecordTimeline，保留圆点状态、独立滚动、时间、空结果及折叠的 JSON。只读权限和审批回调保持原样。见[运行详情对照](../../web/frontend/tests/workflow-run-detail.md)。

审批日志与 MCP 监控详情复用 FluidDrawer 和详情布局。保留自然 Tab 顺序、宽度、关闭方式与退场遮罩；系统要求减少动态效果时跳过动画。MCP 详情保留失败时无页脚、重试及只读权限。手机导航继续使用无动画的同一焦点模式。见[审批日志对照](../../web/frontend/tests/hitl-log-detail.md)和[MCP 详情对照](../../web/frontend/tests/mcp-monitor-detail.md)。

技能资料目录复用 RefreshButton，保留当前尺寸，恢复历史版在等待读取时的回车和空格操作。见[技能目录刷新测试](../../web/frontend/tests/fluid-button.spec.mjs)。

知识目录的页头采用共享刷新按钮，等待读取时仍允许再次点击，保留原有请求、尺寸与焦点。见[知识目录刷新测试](../../web/frontend/tests/knowledge-catalog-refresh.spec.mjs)。

智能体目录的标签、文件名字号和截断提示复用共享组件，保留原空值显示、配色和键盘顺序。见[目录显示测试](../../web/frontend/tests/agent-catalog-display.spec.mjs)。

角色和智能体目录页头刷新采用共享组件，保留尺寸、焦点、键盘触发及等待时的鼠标限制，等待状态由读屏标记表达，减少动态效果时停止旋转。审批日志复用 Fluid 搜索框，保留 350 毫秒延时、清除焦点及分页请求；两个下拉选择保持原状。见[角色刷新对照](../../web/frontend/tests/roles-catalog-refresh.md)、[智能体刷新对照](../../web/frontend/tests/agent-catalog-refresh.md)和[日志搜索对照](../../web/frontend/tests/hitl-log-search.md)。

仪表盘能力与运行态使用语义列表和 Fluid 导航按钮，保留八项名称、数字、加载提示、键盘顺序和导航地址。见[能力列表对照](../../web/frontend/tests/dashboard-capability.md)。

资产概览的统计说明、协议文字、覆盖数量和最近记录文字换用 Fluid 字号。保留浅深主题、窄屏滚动以及原有字号和颜色，见[文字对照测试](../../web/frontend/tests/asset-overview-text.spec.mjs)。

资产概览的 7、30、90 天统计选择采用与外观设置同源的 Base UI 单选组件。保留三项尺寸、方向键、默认 30 天与原有读取参数。见[统计范围测试](../../web/frontend/tests/asset-overview-period.spec.mjs)。

资产概览无读取权限和审计未启用时复用共享 ReadOnlyWarning。审计提示出现时历史记录仍可读，现有权限及读取逻辑未改，见[审计提示测试](../../web/frontend/tests/audit-disabled-notice.spec.mjs)。协议分布为空时使用 Fluid 字号与可读状态区域。保留文案、颜色、位置和原读取权限。见[概览反馈测试](../../web/frontend/tests/asset-overview-feedback.spec.mjs)。

资产概览的协议分布、扫描覆盖和观察覆盖进度条使用 ProgressTrack。保留原来的颜色、4 像素高度及数据比例，并为读屏补充名称。测试仅使用模拟统计，未触发扫描或工具。见[进度条测试](../../web/frontend/tests/asset-overview-progress.spec.mjs)。

仪表盘调用次数与加权风险分共用同一 `ProgressTrack`。保留原有颜色、尺寸、计算和显示文字；读屏可以区分零分、缺失和超过图示上限的分数。见[仪表盘进度条对照](../../web/frontend/tests/dashboard-top-tools.spec.mjs)。

批量任务队列表格和详情也使用 `ProgressTrack`；保留已结束任务的计算、空队列、详情轮询和普通模式的数字过渡。读屏可识别各队列的进度及已结束任务数。见[批量任务进度对照](../../web/frontend/tests/task-queue-progress.md)。

对话计划及测评列表、验收覆盖复用 `ProgressTrack`。保留统计含义、桌面和手机布局，检查打开计划详情后的草稿和阅读位置。验收覆盖的百分比和线条随模拟数据一起更新。见[对话计划与测评进度对照](../../web/frontend/tests/read-only-progress-surfaces.md)。

更新分区的失败记录使用 Fluid Banner；保留正文及备用原因，最多显示六条明细。无记录和未检查提示使用 Fluid 字号。见[只读反馈对照](../../web/frontend/tests/update-readonly-feedback.md)。

更新分区的任务步骤与工作流运行详情共用 `RecordTimeline`。列表使用卡片的可见标题命名，保留步骤顺序、时间、长文字截断和键盘滚动。见[只读任务历史测试](../../web/frontend/tests/update-history.spec.mjs)。

更新分区的安装信息刷新使用 RefreshButton；等待时保持原鼠标与键盘行为，屏幕阅读器只读操作名称。见[读取刷新测试](../../web/frontend/tests/update-status-refresh.spec.mjs)。

账户编辑的显示名称和禁用用户名复用 Fluid Input，表单只验证普通草稿、取消与只读权限。见[账户资料字段测试](../../web/frontend/tests/rbac-user-text.spec.mjs)。

设置的更新分区使用 Fluid 徽标显示安装状态和历史更新结果，保留颜色、尺寸与未知状态提示。测试只读取模拟版本记录，未请求更新、重启或修改更新源。见[只读安装状态测试](../../web/frontend/tests/update-status-badges.spec.mjs)。

存储的三个按钮及归档提示采用 Fluid。隔离按钮对照保留等待时的键盘操作和鼠标限制；归档提示每类最多显示三条错误。整页测试只读取模拟书目状态，未操作存储。见[归档提示](../../web/frontend/tests/storage-archive-report.spec.mjs)和[按钮等待对照](../../web/frontend/tests/storage-action-waiting.spec.mjs)。

存储策略的两个开关复用 RecordSwitch；模拟书目草稿覆盖可访问名称、只读禁用和说明文字点击，未保存策略。见[存储开关测试](../../web/frontend/tests/storage-policy-switches.spec.mjs)。

API 参考目录与只读详情使用 Fluid 方法标签，保留各请求方法的颜色和长路径的换行。见[方法标签测试](../../web/frontend/tests/api-catalog-display.spec.mjs)。

存储设置的三个时间字段和分类保留天数使用 Fluid Input，保持原有整数解析和只读权限。测试只编辑草稿，未保存策略。见[存储字段测试](../../web/frontend/tests/storage-policy-numbers.spec.mjs)。

API 参考目录的两个筛选框使用共享 SearchField 和 Fluid Select。输入文字或选择方法只筛选已读取的规范；恢复筛选条件后仍可看到原先选中的文档。见[图书目录测试](../../web/frontend/tests/api-docs-catalog.spec.mjs)。

## 页面清单

[31 页验证记录与保留项](fluid-page-verification.md)列出每页的证据及尚待核对的范围。以下由源码生成，定位实际控件及调用文件。


“导入的公共提示与确认函数”列记录页面及其局部组件的依赖。最后一列链接到对应的页面源码。`useFluidConfirmation` 使用 Fluid 弹窗，`confirmAction` 是旧弹窗入口；同一页面可能两者并存。导入记录只说明源码依赖，交互测试结果见上文。

<!-- Generated by: node web/frontend/scripts/ui-inventory.mjs -->
| 页面 | 直接使用的 Semi 控件 | 项目共享控件 | 直接使用的 Fluid 控件 | 原生交互元素 | 本地组合候选 | 导入的公共提示与确认函数 | 对应的页面源码 | 直接使用的基础组件 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `dashboard` | `Banner`、`Button`、`Select`、`Space`、`Tag`、`Typography.Text` | `ErrorBanner`、`PageHeader`、`SectionCard`、`SeverityTag`、`StatGrid` | `Button`、`LoadingOverlay`、`LoadingStatus`、`ProgressTrack` | `button` | `DashboardSummaryFeed`、`ProjectSummary`、`RecentFacts`、`RecentVulnerabilities`、`Resolution`、`RiskSummary`、`SeverityChart`、`TopTools`、`VulnerabilityOverview` | — | [`dashboard/index.jsx`](../../web/frontend/src/pages/dashboard/index.jsx)、[`dashboard/vulnerability-overview.jsx`](../../web/frontend/src/pages/dashboard/vulnerability-overview.jsx) | — |
| `chat` | `Avatar`、`Banner`、`Button`、`Card`、`Collapse`、`Collapse.Panel`、`Dropdown`、`Empty`、`Form`、`Input`、`Popover`、`RadioGroup`、`Select`、`SideSheet`、`Slider`、`Space`、`Spin`、`Tag`、`TextArea`、`Tooltip`、`Typography.Paragraph`、`Typography.Text` | `CopyButton`、`ErrorBanner`、`JsonViewer`、`MarkdownView` | `Button`、`Checkbox`、`CompactPagination`、`ConfirmationPopover`、`DisplayBadge`、`FluidDrawer`、`InlineLoading`、`Input`、`ProgressTrack`、`RefreshButton`、`SearchField`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`、`SkeletonParagraph`、`Textarea`、`Tooltip` | `button`、`details`、`form`、`input`、`summary` | `ChatHeader`、`ChatSettings`、`ChatWelcome`、`Composer`、`ConversationAction`、`ConversationList`、`ConversationRow`、`EventLog`、`HeaderBadge`、`HistoryEmpty`、`HitlCard`、`HitlDock`、`LiveRow`、`MessageList`、`MessageRow`、`ModelSettings`、`NoteBlock`、`PlanTasksPanel`、`PlanTasksSheet`、`ProjectFormModal`、`ProjectText`、`ReasoningBlock`、`SettingSelect`、`ToolBlock`、`TurnBody`、`UsageSummaryBlock` | `toastError`、`toastSuccess`、`toastWarning`、`useFluidConfirmation` | [`chat/ChatHeader.jsx`](../../web/frontend/src/pages/chat/ChatHeader.jsx)、[`chat/ChatSettings.jsx`](../../web/frontend/src/pages/chat/ChatSettings.jsx)、[`chat/Composer.jsx`](../../web/frontend/src/pages/chat/Composer.jsx)、[`chat/ConversationList.jsx`](../../web/frontend/src/pages/chat/ConversationList.jsx)、[`chat/HitlCard.jsx`](../../web/frontend/src/pages/chat/HitlCard.jsx)、[`chat/HitlDock.jsx`](../../web/frontend/src/pages/chat/HitlDock.jsx)、[`chat/MessageList.jsx`](../../web/frontend/src/pages/chat/MessageList.jsx)、[`chat/PlanTasksSheet.jsx`](../../web/frontend/src/pages/chat/PlanTasksSheet.jsx)、[`chat/TurnBody.jsx`](../../web/frontend/src/pages/chat/TurnBody.jsx)、[`chat/index.jsx`](../../web/frontend/src/pages/chat/index.jsx)、[`chat/useAgentRun.js`](../../web/frontend/src/pages/chat/useAgentRun.js)、[`chat/useConversationActions.js`](../../web/frontend/src/pages/chat/useConversationActions.js)、[`projects/project-form.jsx`](../../web/frontend/src/pages/projects/project-form.jsx) | — |
| `deep-assessments` | `Banner`、`Button`、`Checkbox`、`Empty`、`Form`、`Form.Input`、`Form.InputNumber`、`Form.RadioGroup`、`Form.Select`、`Form.Slot`、`Form.Switch`、`Form.TextArea`、`Input`、`InputNumber`、`RadioGroup`、`Select`、`Space`、`Spin`、`Switch`、`Tabs`、`Tag`、`TextArea`、`Timeline`、`Timeline.Item`、`Typography.Paragraph`、`Typography.Text` | `CopyButton`、`DataTable`、`Drawer`、`ErrorBanner`、`GraphNodeCard`、`GraphNodeIcon`、`JsonViewer`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard`、`SeverityTag`、`StatGrid`、`StatusTag` | `FluidDrawer`、`Input`、`ProgressTrack`、`Textarea` | `details`、`form`、`summary` | `AcceptanceTab`、`ActiveElapsed`、`AssessmentList`、`AssetPicker`、`AssetsTab`、`CollectionNote`、`CreateAssessmentDrawer`、`EvidenceTab`、`FactsTab`、`FindingsTab`、`GraphBrief`、`GraphCanvas`、`GraphTab`、`IntentsTab`、`LinkedEndpoints`、`OverviewTab`、`ProgressQuestions`、`ProjectAssetScope`、`ProjectFormModal`、`ProjectText`、`ReportTab`、`SourceBrowser`、`SurfaceItemEditor`、`SurfaceItems`、`Workbench` | `confirmAction`、`toastError`、`toastSuccess`、`toastWarning` | [`deep-assessments/AcceptanceTab.jsx`](../../web/frontend/src/pages/deep-assessments/AcceptanceTab.jsx)、[`deep-assessments/AssetsTab.jsx`](../../web/frontend/src/pages/deep-assessments/AssetsTab.jsx)、[`deep-assessments/CreateDrawer.jsx`](../../web/frontend/src/pages/deep-assessments/CreateDrawer.jsx)、[`deep-assessments/EvidenceTab.jsx`](../../web/frontend/src/pages/deep-assessments/EvidenceTab.jsx)、[`deep-assessments/FactsTab.jsx`](../../web/frontend/src/pages/deep-assessments/FactsTab.jsx)、[`deep-assessments/FindingsTab.jsx`](../../web/frontend/src/pages/deep-assessments/FindingsTab.jsx)、[`deep-assessments/GraphBrief.jsx`](../../web/frontend/src/pages/deep-assessments/GraphBrief.jsx)、[`deep-assessments/GraphCanvas.jsx`](../../web/frontend/src/pages/deep-assessments/GraphCanvas.jsx)、[`deep-assessments/GraphTab.jsx`](../../web/frontend/src/pages/deep-assessments/GraphTab.jsx)、[`deep-assessments/IntentsTab.jsx`](../../web/frontend/src/pages/deep-assessments/IntentsTab.jsx)、[`deep-assessments/List.jsx`](../../web/frontend/src/pages/deep-assessments/List.jsx)、[`deep-assessments/OverviewTab.jsx`](../../web/frontend/src/pages/deep-assessments/OverviewTab.jsx)、[`deep-assessments/ProgressQuestions.jsx`](../../web/frontend/src/pages/deep-assessments/ProgressQuestions.jsx)、[`deep-assessments/ReportTab.jsx`](../../web/frontend/src/pages/deep-assessments/ReportTab.jsx)、[`deep-assessments/SurfaceItems.jsx`](../../web/frontend/src/pages/deep-assessments/SurfaceItems.jsx)、[`deep-assessments/Workbench.jsx`](../../web/frontend/src/pages/deep-assessments/Workbench.jsx)、[`deep-assessments/index.jsx`](../../web/frontend/src/pages/deep-assessments/index.jsx)、[`projects/project-form.jsx`](../../web/frontend/src/pages/projects/project-form.jsx) | — |
| `hitl` | `Badge`、`Banner`、`Button`、`Empty`、`Input`、`Pagination`、`Radio`、`RadioGroup`、`Select`、`Space`、`Spin`、`Tabs`、`Tabs.TabPane`、`Tag`、`TextArea`、`Typography.Text` | `CopyButton`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`PageHeader`、`SectionCard` | `DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`InlineLoading`、`SearchField` | `button` | `ContextBlocks`、`LogDetail`、`LogsPanel`、`PendingItem`、`PendingPanel`、`StrategyPanel`、`WhitelistPanel` | `confirmAction`、`toastError`、`toastSuccess`、`toastWarning` | [`hitl/blocks.jsx`](../../web/frontend/src/pages/hitl/blocks.jsx)、[`hitl/index.jsx`](../../web/frontend/src/pages/hitl/index.jsx)、[`hitl/logs-panel.jsx`](../../web/frontend/src/pages/hitl/logs-panel.jsx)、[`hitl/pending-panel.jsx`](../../web/frontend/src/pages/hitl/pending-panel.jsx)、[`hitl/strategy-panel.jsx`](../../web/frontend/src/pages/hitl/strategy-panel.jsx)、[`hitl/whitelist-panel.jsx`](../../web/frontend/src/pages/hitl/whitelist-panel.jsx) | — |
| `tool-guard` | `Banner`、`Button`、`Collapse`、`Collapse.Panel`、`Input`、`Space`、`Switch`、`Tag`、`TextArea`、`Typography.Text` | `ErrorBanner`、`PageHeader`、`SectionCard` | — | — | `RuleCard`、`TestPanel` | `confirmAction`、`toastError`、`toastSuccess` | [`tool-guard/RuleCard.jsx`](../../web/frontend/src/pages/tool-guard/RuleCard.jsx)、[`tool-guard/TestPanel.jsx`](../../web/frontend/src/pages/tool-guard/TestPanel.jsx)、[`tool-guard/index.jsx`](../../web/frontend/src/pages/tool-guard/index.jsx) | — |
| `projects` | `Banner`、`Button`、`Checkbox`、`Empty`、`Form`、`Form.Input`、`Form.InputNumber`、`Form.TagInput`、`Form.TextArea`、`Input`、`Select`、`Space`、`Spin`、`Tag`、`TextArea`、`Typography.Paragraph`、`Typography.Text` | `DrawerFormSelect`、`DrawerSelect`、`ErrorBanner`、`GraphNodeCard`、`GraphNodeIcon`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard`、`StatGrid` | `Button`、`CompactPagination`、`ConfirmationPopover`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`Input`、`RecordSwitch`、`RefreshButton`、`SectionSeparator`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`、`TabsPanel`、`Textarea`、`UnderlinedTabs` | `button` | `AssetClassificationSelect`、`AssetEditorModal`、`AssetTextInput`、`ConfidenceTag`、`ConversationsPanel`、`FactDetailSheet`、`FactFormModal`、`FactGraphCanvas`、`FactGraphPanel`、`FactsPanel`、`GraphSearch`、`ProjectDetail`、`ProjectFormModal`、`ProjectSummaryBadge`、`ProjectText`、`SettingsPanel` | `confirmAction`、`toastError`、`toastSuccess`、`toastWarning`、`useFluidConfirmation` | [`asset-library/components/AssetEditorModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetEditorModal.jsx)、[`projects/conversations-panel.jsx`](../../web/frontend/src/pages/projects/conversations-panel.jsx)、[`projects/detail.jsx`](../../web/frontend/src/pages/projects/detail.jsx)、[`projects/fact-detail.jsx`](../../web/frontend/src/pages/projects/fact-detail.jsx)、[`projects/fact-form.jsx`](../../web/frontend/src/pages/projects/fact-form.jsx)、[`projects/fact-graph-canvas.jsx`](../../web/frontend/src/pages/projects/fact-graph-canvas.jsx)、[`projects/fact-graph.jsx`](../../web/frontend/src/pages/projects/fact-graph.jsx)、[`projects/facts-panel.jsx`](../../web/frontend/src/pages/projects/facts-panel.jsx)、[`projects/index.jsx`](../../web/frontend/src/pages/projects/index.jsx)、[`projects/project-form.jsx`](../../web/frontend/src/pages/projects/project-form.jsx)、[`projects/settings-panel.jsx`](../../web/frontend/src/pages/projects/settings-panel.jsx) | — |
| `asset-overview` | `Button`、`Space`、`Tooltip`、`Typography.Text` | `ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid` | `Button`、`DisplayBadge`、`FluidDataTable`、`ProgressTrack`、`ReadOnlyWarning`、`Tooltip` | — | `AssetBadge`、`OverviewText`、`PeriodSelector`、`ProtocolTag`、`RiskTag`、`TooltipText` | — | [`asset-library/components/AssetBits.jsx`](../../web/frontend/src/pages/asset-library/components/AssetBits.jsx)、[`asset-overview/index.jsx`](../../web/frontend/src/pages/asset-overview/index.jsx) | Base UI：`DirectionProvider`、`Radio.Root`、`RadioGroup` |
| `asset-library` | `Banner`、`Button`、`Form`、`Form.Input`、`Form.InputNumber`、`Form.TagInput`、`Form.TextArea`、`Radio`、`RadioGroup`、`Space`、`TextArea`、`Tooltip`、`Typography.Text` | `CopyButton`、`DrawerFormSelect`、`ErrorBanner`、`KeyValueList`、`PageHeader`、`SectionCard` | `Accordion`、`AccordionContent`、`AccordionItem`、`AccordionTrigger`、`Banner`、`BannerTitle`、`Button`、`Combobox`、`ComboboxContent`、`ComboboxEmpty`、`ComboboxInput`、`ComboboxItem`、`ComboboxList`、`CompactSwitch`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`Input`、`SectionSeparator`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`、`Tooltip` | `input` | `AssetBadge`、`AssetBulkEditModal`、`AssetChoice`、`AssetClassificationSelect`、`AssetDetailDrawer`、`AssetEditorModal`、`AssetFilterBar`、`AssetImportModal`、`AssetLibraryWorkspace`、`AssetMergeModal`、`AssetProjectModal`、`AssetStatusTag`、`AssetTable`、`AssetTextInput`、`BulkTextInput`、`ProtocolTag`、`RiskTag`、`SearchChoice`、`TagList`、`TextFilter`、`TooltipText` | `toastError`、`toastSuccess`、`toastWarning`、`useFluidConfirmation` | [`asset-library/components/AssetBits.jsx`](../../web/frontend/src/pages/asset-library/components/AssetBits.jsx)、[`asset-library/components/AssetBulkEditModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetBulkEditModal.jsx)、[`asset-library/components/AssetChoice.jsx`](../../web/frontend/src/pages/asset-library/components/AssetChoice.jsx)、[`asset-library/components/AssetDetailDrawer.jsx`](../../web/frontend/src/pages/asset-library/components/AssetDetailDrawer.jsx)、[`asset-library/components/AssetEditorModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetEditorModal.jsx)、[`asset-library/components/AssetFilterBar.jsx`](../../web/frontend/src/pages/asset-library/components/AssetFilterBar.jsx)、[`asset-library/components/AssetImportModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetImportModal.jsx)、[`asset-library/components/AssetMergeModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetMergeModal.jsx)、[`asset-library/components/AssetProjectModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetProjectModal.jsx)、[`asset-library/components/AssetTable.jsx`](../../web/frontend/src/pages/asset-library/components/AssetTable.jsx)、[`asset-library/index.jsx`](../../web/frontend/src/pages/asset-library/index.jsx) | — |
| `info-collect` | `Banner`、`Button`、`Empty`、`Input`、`InputNumber`、`Pagination`、`Select`、`SideSheet`、`Space`、`Spin`、`Switch`、`TextArea`、`Tooltip`、`Typography.Text` | `DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`PageHeader`、`SectionCard` | `DisplayBadge`、`Tooltip` | `a` | `AssetBadge`、`FofaParseModal`、`FofaResultTable`、`TooltipText` | `toastError`、`toastSuccess`、`toastWarning` | [`asset-library/components/AssetBits.jsx`](../../web/frontend/src/pages/asset-library/components/AssetBits.jsx)、[`info-collect/components/FofaParseModal.jsx`](../../web/frontend/src/pages/info-collect/components/FofaParseModal.jsx)、[`info-collect/components/FofaResultTable.jsx`](../../web/frontend/src/pages/info-collect/components/FofaResultTable.jsx)、[`info-collect/index.jsx`](../../web/frontend/src/pages/info-collect/index.jsx) | — |
| `vulnerabilities` | `Button`、`Collapse`、`Collapse.Panel`、`Form`、`Form.Input`、`Form.TextArea`、`Input`、`Radio`、`RadioGroup`、`Select`、`SideSheet`、`Space`、`Spin`、`Tabs`、`Tabs.TabPane`、`Tag`、`Timeline`、`Timeline.Item`、`Tree`、`Typography.Paragraph`、`Typography.Text` | `CopyButton`、`Drawer`、`DrawerFormSelect`、`ErrorBanner`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard`、`SeverityTag`、`StatGrid`、`StatusTag` | `FluidDataTable`、`FluidDrawer` | — | `DetailDrawer`、`EditModal`、`FilterBar`、`GroupNavigator`、`GroupOverview`、`Narrative`、`RelatedFacts`、`RetestModal`、`Section`、`SourceCell`、`TitleLayout`、`VulnTable` | `confirmAction`、`toastError`、`toastSuccess`、`toastWarning` | [`vulnerabilities/DetailDrawer.jsx`](../../web/frontend/src/pages/vulnerabilities/DetailDrawer.jsx)、[`vulnerabilities/EditModal.jsx`](../../web/frontend/src/pages/vulnerabilities/EditModal.jsx)、[`vulnerabilities/FilterBar.jsx`](../../web/frontend/src/pages/vulnerabilities/FilterBar.jsx)、[`vulnerabilities/GroupNavigator.jsx`](../../web/frontend/src/pages/vulnerabilities/GroupNavigator.jsx)、[`vulnerabilities/List.jsx`](../../web/frontend/src/pages/vulnerabilities/List.jsx)、[`vulnerabilities/RetestModal.jsx`](../../web/frontend/src/pages/vulnerabilities/RetestModal.jsx)、[`vulnerabilities/index.jsx`](../../web/frontend/src/pages/vulnerabilities/index.jsx) | — |
| `tasks` | `Button`、`Checkbox`、`Input`、`Select`、`SideSheet`、`Space`、`Tag`、`TextArea`、`Typography.Text` | `DataTable`、`Drawer`、`ErrorBanner`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard`、`StatGrid` | `FluidDataTable`、`ProgressTrack`、`TabsPanel`、`UnderlinedTabs` | `button` | `LiveTasks`、`QueueDetailDrawer`、`QueueFormModal`、`TaskStatusTag` | `confirmAction`、`toastError`、`toastSuccess` | [`tasks/index.jsx`](../../web/frontend/src/pages/tasks/index.jsx)、[`tasks/live-tasks.jsx`](../../web/frontend/src/pages/tasks/live-tasks.jsx)、[`tasks/queue-detail.jsx`](../../web/frontend/src/pages/tasks/queue-detail.jsx)、[`tasks/queue-form.jsx`](../../web/frontend/src/pages/tasks/queue-form.jsx) | — |
| `workflows` | `Banner`、`Button`、`Checkbox`、`Input`、`InputNumber`、`Radio`、`RadioGroup`、`Space`、`Switch`、`Tag`、`TextArea`、`Typography.Paragraph`、`Typography.Text` | `Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`PageHeader`、`SectionCard`、`StatGrid` | `FluidDataTable`、`FluidDrawer`、`RecordTimeline`、`TabsPanel`、`UnderlinedTabs` | `button`、`input` | `GraphPreview`、`PackageImportModal`、`RunDetailDrawer`、`RunsPanel`、`WorkflowDetailDrawer`、`WorkflowFormModal` | `confirmAction`、`toastError`、`toastSuccess` | [`workflows/index.jsx`](../../web/frontend/src/pages/workflows/index.jsx)、[`workflows/package-import.jsx`](../../web/frontend/src/pages/workflows/package-import.jsx)、[`workflows/run-detail.jsx`](../../web/frontend/src/pages/workflows/run-detail.jsx)、[`workflows/runs-panel.jsx`](../../web/frontend/src/pages/workflows/runs-panel.jsx)、[`workflows/workflow-detail.jsx`](../../web/frontend/src/pages/workflows/workflow-detail.jsx)、[`workflows/workflow-form.jsx`](../../web/frontend/src/pages/workflows/workflow-form.jsx) | — |
| `webshell` | `Button`、`Empty`、`Form`、`Form.Input`、`Form.Select`、`Input`、`Space`、`Spin`、`Tabs`、`Tag`、`TextArea`、`Typography.Text` | `CopyButton`、`DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`、`MarkdownView`、`PageHeader` | — | `button` | `AiTab`、`ConnectionForm`、`FilesTab`、`HistoryTab`、`TerminalTab` | `confirmAction`、`toastError`、`toastSuccess`、`toastWarning` | [`webshell/AiTab.jsx`](../../web/frontend/src/pages/webshell/AiTab.jsx)、[`webshell/ConnectionForm.jsx`](../../web/frontend/src/pages/webshell/ConnectionForm.jsx)、[`webshell/FilesTab.jsx`](../../web/frontend/src/pages/webshell/FilesTab.jsx)、[`webshell/HistoryTab.jsx`](../../web/frontend/src/pages/webshell/HistoryTab.jsx)、[`webshell/TerminalTab.jsx`](../../web/frontend/src/pages/webshell/TerminalTab.jsx)、[`webshell/index.jsx`](../../web/frontend/src/pages/webshell/index.jsx) | — |
| `c2-listeners` | `Button`、`Form`、`Form.Input`、`Form.Select`、`Form.Switch`、`Space`、`Tag`、`Typography.Text` | `CopyButton`、`DataTable`、`Drawer`、`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid` | — | — | `ListenerForm` | `confirmAction`、`toastError`、`toastSuccess` | [`c2-listeners/ListenerForm.jsx`](../../web/frontend/src/pages/c2-listeners/ListenerForm.jsx)、[`c2-listeners/index.jsx`](../../web/frontend/src/pages/c2-listeners/index.jsx)、[`c2-sessions/components/c2-shared.jsx`](../../web/frontend/src/pages/c2-sessions/components/c2-shared.jsx) | — |
| `c2-sessions` | `Button`、`Checkbox`、`Empty`、`Input`、`Select`、`Space`、`Spin`、`Tabs`、`Tag`、`TextArea`、`Typography.Text` | `DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`PageHeader`、`SectionCard` | — | `button` | `SessionDetail`、`SessionFiles`、`SessionInfo`、`SessionTasks`、`SessionTerminal`、`TimeText` | `confirmAction`、`toastError`、`toastSuccess`、`toastWarning` | [`c2-sessions/SessionDetail.jsx`](../../web/frontend/src/pages/c2-sessions/SessionDetail.jsx)、[`c2-sessions/SessionFiles.jsx`](../../web/frontend/src/pages/c2-sessions/SessionFiles.jsx)、[`c2-sessions/SessionInfo.jsx`](../../web/frontend/src/pages/c2-sessions/SessionInfo.jsx)、[`c2-sessions/SessionTasks.jsx`](../../web/frontend/src/pages/c2-sessions/SessionTasks.jsx)、[`c2-sessions/SessionTerminal.jsx`](../../web/frontend/src/pages/c2-sessions/SessionTerminal.jsx)、[`c2-sessions/components/c2-shared.jsx`](../../web/frontend/src/pages/c2-sessions/components/c2-shared.jsx)、[`c2-sessions/index.jsx`](../../web/frontend/src/pages/c2-sessions/index.jsx) | — |
| `c2-tasks` | `Button`、`Form`、`Form.Input`、`Form.Select`、`Input`、`Select`、`Space`、`Tag`、`Typography.Text` | `DataTable`、`Drawer`、`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid` | — | — | `CreateTaskModal`、`TimePresetBar`、`TimeText` | `confirmAction`、`toastError`、`toastSuccess` | [`c2-sessions/components/c2-shared.jsx`](../../web/frontend/src/pages/c2-sessions/components/c2-shared.jsx)、[`c2-tasks/CreateTaskModal.jsx`](../../web/frontend/src/pages/c2-tasks/CreateTaskModal.jsx)、[`c2-tasks/index.jsx`](../../web/frontend/src/pages/c2-tasks/index.jsx) | — |
| `c2-payloads` | `Button`、`Input`、`Select`、`Space`、`Tag`、`Typography.Text`、`Typography.Title` | `CopyButton`、`DataTable`、`ErrorBanner`、`PageHeader`、`SectionCard` | — | — | — | `toastError`、`toastSuccess`、`toastWarning` | [`c2-payloads/index.jsx`](../../web/frontend/src/pages/c2-payloads/index.jsx)、[`c2-sessions/components/c2-shared.jsx`](../../web/frontend/src/pages/c2-sessions/components/c2-shared.jsx) | — |
| `c2-events` | `Button`、`Input`、`Select`、`SideSheet`、`Space`、`Tag`、`Typography.Text` | `DataTable`、`ErrorBanner`、`JsonViewer`、`PageHeader`、`SectionCard`、`StatGrid` | — | `button` | `TimePresetBar`、`TimeText` | `confirmAction`、`toastError`、`toastSuccess` | [`c2-events/index.jsx`](../../web/frontend/src/pages/c2-events/index.jsx)、[`c2-sessions/components/c2-shared.jsx`](../../web/frontend/src/pages/c2-sessions/components/c2-shared.jsx) | — |
| `c2-profiles` | `Button`、`Form`、`Form.Input`、`Form.TextArea`、`Space`、`Tag`、`Typography.Text` | `DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`、`PageHeader`、`SectionCard`、`StatGrid` | — | `button` | `ProfileForm` | `confirmAction`、`toastError`、`toastSuccess`、`toastWarning` | [`c2-profiles/ProfileForm.jsx`](../../web/frontend/src/pages/c2-profiles/ProfileForm.jsx)、[`c2-profiles/index.jsx`](../../web/frontend/src/pages/c2-profiles/index.jsx) | — |
| `chat-files` | — | `CopyButton`、`ErrorBanner`、`PageHeader`、`SectionCard` | `Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`Input`、`Loading`、`OverflowText`、`RefreshButton`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger` | `input` | `FilterMenu`、`PreviewDrawer` | `toastError`、`toastSuccess`、`toastWarning`、`useFluidConfirmation` | [`chat-files/PreviewDrawer.jsx`](../../web/frontend/src/pages/chat-files/PreviewDrawer.jsx)、[`chat-files/index.jsx`](../../web/frontend/src/pages/chat-files/index.jsx) | — |
| `mcp-monitor` | `Banner`、`Button`、`Modal`、`Select`、`Space`、`Tag`、`TextArea`、`Typography.Text` | `CopyButton`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`PageHeader`、`SectionCard`、`StatCard`、`StatGrid` | `Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`InlineLoading`、`SearchField` | `button` | `CallsTimeline`、`ExecutionDetail`、`ExecutionStatusTag`、`ExecutionTable`、`MonitorStats`、`ToolRankCard` | `confirmAction`、`toastError`、`toastSuccess`、`toastWarning` | [`mcp-monitor/detail.jsx`](../../web/frontend/src/pages/mcp-monitor/detail.jsx)、[`mcp-monitor/executions.jsx`](../../web/frontend/src/pages/mcp-monitor/executions.jsx)、[`mcp-monitor/index.jsx`](../../web/frontend/src/pages/mcp-monitor/index.jsx)、[`mcp-monitor/stats.jsx`](../../web/frontend/src/pages/mcp-monitor/stats.jsx)、[`mcp-monitor/timeline.jsx`](../../web/frontend/src/pages/mcp-monitor/timeline.jsx) | — |
| `mcp-management` | `Banner`、`Button`、`Checkbox`、`Input`、`Select`、`Space`、`Switch`、`Tag`、`TextArea`、`Typography.Text` | `CopyButton`、`DataTable`、`Drawer`、`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid` | — | — | `ExternalMcpPanel`、`ToolsPanel` | `confirmAction`、`toastError`、`toastSuccess` | [`mcp-management/external-mcp.jsx`](../../web/frontend/src/pages/mcp-management/external-mcp.jsx)、[`mcp-management/index.jsx`](../../web/frontend/src/pages/mcp-management/index.jsx)、[`mcp-management/tools-panel.jsx`](../../web/frontend/src/pages/mcp-management/tools-panel.jsx) | — |
| `knowledge-retrieval-logs` | — | `ErrorBanner`、`JsonViewer`、`KeyValueList`、`PageHeader`、`SectionCard` | `Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`Input`、`OverflowText`、`RefreshButton`、`SearchField` | — | — | `toastError`、`toastSuccess`、`useFluidConfirmation` | [`knowledge-retrieval-logs/index.jsx`](../../web/frontend/src/pages/knowledge-retrieval-logs/index.jsx) | — |
| `knowledge-management` | `Button`、`Form`、`Form.Input`、`Space`、`Typography.Text` | `ErrorBanner`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard`、`StatGrid` | `Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`FormFields`、`FormInput`、`RecordActions`、`RefreshButton`、`SearchField`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`、`Textarea` | — | `KnowledgeBodyField` | `toastError`、`toastSuccess`、`useFluidConfirmation` | [`knowledge-management/KnowledgeBodyField.jsx`](../../web/frontend/src/pages/knowledge-management/KnowledgeBodyField.jsx)、[`knowledge-management/index.jsx`](../../web/frontend/src/pages/knowledge-management/index.jsx) | — |
| `skills-monitor` | `Button`、`Space` | `ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid` | `FluidDataTable`、`RefreshButton` | — | — | `confirmAction`、`toastError`、`toastSuccess` | [`skills-monitor/index.jsx`](../../web/frontend/src/pages/skills-monitor/index.jsx) | — |
| `skills-management` | `Form` | `ErrorBanner`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard` | `Button`、`FluidDataTable`、`FluidDrawer`、`FormFields`、`FormInput`、`FormTextarea`、`OverflowText`、`RefreshButton`、`SearchField`、`Textarea` | — | `SkillDetail` | `toastError`、`toastSuccess`、`useFluidConfirmation` | [`skills-management/index.jsx`](../../web/frontend/src/pages/skills-management/index.jsx) | — |
| `agents-management` | `Button`、`Form`、`Form.Input`、`Form.Select`、`Form.TextArea`、`Space`、`Typography.Text` | `Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard` | `DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`OverflowText`、`RefreshButton`、`SearchField` | — | `AgentCatalogBadge` | `confirmAction`、`toastError`、`toastSuccess` | [`agents-management/index.jsx`](../../web/frontend/src/pages/agents-management/index.jsx) | — |
| `roles-management` | `Banner`、`Button`、`Checkbox`、`Empty`、`Input`、`Pagination`、`Radio`、`RadioGroup`、`Select`、`Space`、`Spin`、`Switch`、`Tag`、`TextArea`、`Typography.Text` | `Drawer`、`ErrorBanner`、`PageHeader`、`SectionCard` | `Button`、`DisplayBadge`、`FluidDataTable`、`OverflowText`、`RefreshButton`、`SearchField` | — | `RoleCatalogBadge`、`RoleEditorDrawer` | `toastError`、`toastSuccess`、`useFluidConfirmation` | [`roles-management/index.jsx`](../../web/frontend/src/pages/roles-management/index.jsx)、[`roles-management/role-editor-drawer.jsx`](../../web/frontend/src/pages/roles-management/role-editor-drawer.jsx) | — |
| `platform-rbac` | `Button`、`Checkbox`、`Form`、`Form.Input`、`Form.Slot`、`Form.Switch`、`Form.TextArea`、`Input`、`Space`、`Typography.Text` | `DrawerFormSelect`、`DrawerSelect`、`ErrorBanner`、`PageHeader`、`SectionCard` | `Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`Input`、`RecordActions`、`Tabs`、`TabsItem`、`TabsPanel` | — | `PermissionPicker`、`ResourceGrant`、`RoleTextInput`、`UserIdentityInput` | `toastError`、`toastSuccess`、`useFluidConfirmation` | [`platform-rbac/ResourceGrant.jsx`](../../web/frontend/src/pages/platform-rbac/ResourceGrant.jsx)、[`platform-rbac/index.jsx`](../../web/frontend/src/pages/platform-rbac/index.jsx) | — |
| `settings` | `Banner`、`Button`、`Collapse`、`Collapse.Panel`、`DatePicker`、`Input`、`Select`、`SideSheet`、`Space`、`Switch`、`Tag`、`TextArea`、`Tooltip`、`Typography.Paragraph`、`Typography.Text` | `CopyButton`、`DataTable`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`PageHeader`、`SectionCard`、`StatGrid` | `Banner`、`BannerTitle`、`Button`、`DisplayBadge`、`DropdownContent`、`DropdownMenu`、`DropdownTrigger`、`FluidDataTable`、`FluidDrawer`、`FluidHoverHighlight`、`Input`、`MenuItem`、`ReadOnlyWarning`、`RecordSwitch`、`RecordTimeline`、`RefreshButton`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`、`SizeProvider`、`SkeletonParagraph`、`Tooltip` | `form` | `AppearanceChoice`、`AuditCellTooltip`、`AuditDetail`、`AuditFilterInput`、`AuditFilterSelect`、`CategoryLines`、`CategorySwitch`、`CategoryTip`、`Component`、`ConversationPicker`、`DiskUsage`、`HTMLAttributes`、`HTMLDivElement`、`Hint`、`LoadingBlock`、`Mono`、`NumberFilter`、`OverflowMenu`、`PermissionBanner`、`PolicyNumberInput`、`ProbeOutput`、`ProbePanel`、`RadioGroup`、`RadioGroupContext.Provider`、`RadioGroupContextValue`、`RadioItem`、`ResultTag`、`SchemaBody`、`SettingsTabs`、`StorageActionButton`、`StorageArchiveReport`、`SummaryBadge`、`ToolsPanel`、`UpdateStatusBadge` | `confirmAction`、`toastError`、`toastSuccess`、`toastWarning` | [`settings/SettingsTabs.jsx`](../../web/frontend/src/pages/settings/SettingsTabs.jsx)、[`settings/index.jsx`](../../web/frontend/src/pages/settings/index.jsx)、[`settings/sections/AppearanceSection.jsx`](../../web/frontend/src/pages/settings/sections/AppearanceSection.jsx)、[`settings/sections/AuditSection.jsx`](../../web/frontend/src/pages/settings/sections/AuditSection.jsx)、[`settings/sections/BasicSection.jsx`](../../web/frontend/src/pages/settings/sections/BasicSection.jsx)、[`settings/sections/ModelsSection.jsx`](../../web/frontend/src/pages/settings/sections/ModelsSection.jsx)、[`settings/sections/ProbePanel.jsx`](../../web/frontend/src/pages/settings/sections/ProbePanel.jsx)、[`settings/sections/StorageActionButton.jsx`](../../web/frontend/src/pages/settings/sections/StorageActionButton.jsx)、[`settings/sections/StorageSection.jsx`](../../web/frontend/src/pages/settings/sections/StorageSection.jsx)、[`settings/sections/TokenUsageSection.jsx`](../../web/frontend/src/pages/settings/sections/TokenUsageSection.jsx)、[`settings/sections/ToolsPanel.jsx`](../../web/frontend/src/pages/settings/sections/ToolsPanel.jsx)、[`settings/sections/UpdateSection.jsx`](../../web/frontend/src/pages/settings/sections/UpdateSection.jsx)、[`settings/sections/appearance/radio-group.tsx`](../../web/frontend/src/pages/settings/sections/appearance/radio-group.tsx)、[`settings/sections/common.jsx`](../../web/frontend/src/pages/settings/sections/common.jsx) | Base UI：`Combobox.Clear`、`Combobox.Empty`、`Combobox.Input`、`Combobox.InputGroup`、`Combobox.Item`、`Combobox.ItemIndicator`、`Combobox.List`、`Combobox.Popup`、`Combobox.Portal`、`Combobox.Positioner`、`Combobox.Root`、`Combobox.Trigger`、`DirectionProvider`、`Radio.Root`、`RadioGroup`、`Tabs.List`、`Tabs.Panel`、`Tabs.Root`、`Tabs.Tab` |
| `api-docs` | `Button`、`Input`、`Space`、`Tag`、`TextArea`、`Typography.Text` | `JsonViewer`、`PageHeader`、`SectionCard` | `Button`、`DisplayBadge`、`SearchField`、`SectionSeparator`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`、`Tabs`、`TabsItem`、`TabsPanel` | `button` | `MethodBadge`、`ReferenceTabs`、`TryPanel` | `toastError` | [`api-docs/index.jsx`](../../web/frontend/src/pages/api-docs/index.jsx) | — |

### 按源文件查找控件

下列每行列出该文件直接渲染的 Semi、共享、Fluid、原生控件、Base UI 和 Radix UI 基础组件，并列出导入的公共提示与确认函数。多个页面引用同一文件时只列一次。条件分支可能只显示其中一种控件；此处记录源码位置，浏览器验证结果见上文。

- [`agents-management/index.jsx`](../../web/frontend/src/pages/agents-management/index.jsx) — Semi：`Button`、`Form`、`Form.Input`、`Form.Select`、`Form.TextArea`、`Space`、`Typography.Text`；共享：`Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard`；Fluid：`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`OverflowText`、`RefreshButton`、`SearchField`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`api-docs/index.jsx`](../../web/frontend/src/pages/api-docs/index.jsx) — Semi：`Button`、`Input`、`Space`、`Tag`、`TextArea`、`Typography.Text`；共享：`JsonViewer`、`PageHeader`、`SectionCard`；Fluid：`Button`、`DisplayBadge`、`SearchField`、`SectionSeparator`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`、`Tabs`、`TabsItem`、`TabsPanel`；原生：`button`；提示与确认函数：`toastError`
- [`asset-library/components/AssetBits.jsx`](../../web/frontend/src/pages/asset-library/components/AssetBits.jsx) — Semi：`Tooltip`、`Typography.Text`；Fluid：`DisplayBadge`、`Tooltip`
- [`asset-library/components/AssetBulkEditModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetBulkEditModal.jsx) — Fluid：`Banner`、`BannerTitle`、`FluidDrawer`、`Input`；提示与确认函数：`toastSuccess`
- [`asset-library/components/AssetChoice.jsx`](../../web/frontend/src/pages/asset-library/components/AssetChoice.jsx) — Fluid：`Button`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`
- [`asset-library/components/AssetDetailDrawer.jsx`](../../web/frontend/src/pages/asset-library/components/AssetDetailDrawer.jsx) — Semi：`Button`、`Space`、`Typography.Text`；共享：`CopyButton`、`KeyValueList`；Fluid：`Button`、`FluidDrawer`、`SectionSeparator`
- [`asset-library/components/AssetEditorModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetEditorModal.jsx) — Semi：`Banner`、`Button`、`Form`、`Form.Input`、`Form.InputNumber`、`Form.TagInput`、`Form.TextArea`、`Space`；共享：`DrawerFormSelect`；Fluid：`Button`、`FluidDrawer`、`Input`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`；提示与确认函数：`toastSuccess`、`toastWarning`
- [`asset-library/components/AssetFilterBar.jsx`](../../web/frontend/src/pages/asset-library/components/AssetFilterBar.jsx) — Fluid：`Accordion`、`AccordionContent`、`AccordionItem`、`AccordionTrigger`、`Button`、`Combobox`、`ComboboxContent`、`ComboboxEmpty`、`ComboboxInput`、`ComboboxItem`、`ComboboxList`、`Input`
- [`asset-library/components/AssetImportModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetImportModal.jsx) — Semi：`Banner`、`Button`、`RadioGroup`、`Space`、`TextArea`、`Typography.Text`；Fluid：`FluidDataTable`、`FluidDrawer`；原生：`input`；提示与确认函数：`toastSuccess`、`toastWarning`
- [`asset-library/components/AssetMergeModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetMergeModal.jsx) — Semi：`Banner`、`Radio`、`RadioGroup`、`Space`、`Typography.Text`；Fluid：`FluidDrawer`；提示与确认函数：`toastSuccess`
- [`asset-library/components/AssetProjectModal.jsx`](../../web/frontend/src/pages/asset-library/components/AssetProjectModal.jsx) — Fluid：`Banner`、`BannerTitle`、`Combobox`、`ComboboxContent`、`ComboboxEmpty`、`ComboboxInput`、`ComboboxItem`、`ComboboxList`、`CompactSwitch`、`FluidDrawer`；提示与确认函数：`toastSuccess`
- [`asset-library/components/AssetTable.jsx`](../../web/frontend/src/pages/asset-library/components/AssetTable.jsx) — Fluid：`Button`、`FluidDataTable`；提示与确认函数：`toastError`、`useFluidConfirmation`
- [`asset-library/index.jsx`](../../web/frontend/src/pages/asset-library/index.jsx) — Semi：`Banner`、`Button`、`Space`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`；提示与确认函数：`toastError`、`toastSuccess`、`toastWarning`、`useFluidConfirmation`
- [`asset-overview/index.jsx`](../../web/frontend/src/pages/asset-overview/index.jsx) — Semi：`Button`、`Space`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid`；Fluid：`Button`、`FluidDataTable`、`ProgressTrack`、`ReadOnlyWarning`；Base UI：`DirectionProvider`、`Radio.Root`、`RadioGroup`
- [`c2-events/index.jsx`](../../web/frontend/src/pages/c2-events/index.jsx) — Semi：`Button`、`Input`、`Select`、`SideSheet`、`Space`、`Tag`、`Typography.Text`；共享：`DataTable`、`ErrorBanner`、`JsonViewer`、`PageHeader`、`SectionCard`、`StatGrid`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`c2-listeners/ListenerForm.jsx`](../../web/frontend/src/pages/c2-listeners/ListenerForm.jsx) — Semi：`Button`、`Form`、`Form.Input`、`Form.Select`、`Form.Switch`、`Space`、`Typography.Text`；共享：`Drawer`
- [`c2-listeners/index.jsx`](../../web/frontend/src/pages/c2-listeners/index.jsx) — Semi：`Button`、`Space`、`Tag`、`Typography.Text`；共享：`CopyButton`、`DataTable`、`Drawer`、`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`c2-payloads/index.jsx`](../../web/frontend/src/pages/c2-payloads/index.jsx) — Semi：`Button`、`Input`、`Select`、`Space`、`Tag`、`Typography.Text`、`Typography.Title`；共享：`CopyButton`、`DataTable`、`ErrorBanner`、`PageHeader`、`SectionCard`；提示与确认函数：`toastError`、`toastSuccess`、`toastWarning`
- [`c2-profiles/ProfileForm.jsx`](../../web/frontend/src/pages/c2-profiles/ProfileForm.jsx) — Semi：`Button`、`Form`、`Form.Input`、`Form.TextArea`、`Space`、`Typography.Text`；共享：`Drawer`；提示与确认函数：`toastWarning`
- [`c2-profiles/index.jsx`](../../web/frontend/src/pages/c2-profiles/index.jsx) — Semi：`Button`、`Space`、`Tag`、`Typography.Text`；共享：`DataTable`、`ErrorBanner`、`JsonViewer`、`PageHeader`、`SectionCard`、`StatGrid`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`c2-sessions/SessionDetail.jsx`](../../web/frontend/src/pages/c2-sessions/SessionDetail.jsx) — Semi：`Button`、`Input`、`Space`、`Tabs`、`Tag`、`TextArea`、`Typography.Text`；共享：`Drawer`、`ErrorBanner`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`、`toastWarning`
- [`c2-sessions/SessionFiles.jsx`](../../web/frontend/src/pages/c2-sessions/SessionFiles.jsx) — Semi：`Button`、`Input`、`Space`、`Typography.Text`；共享：`DataTable`、`ErrorBanner`；原生：`button`；提示与确认函数：`toastError`、`toastSuccess`、`toastWarning`
- [`c2-sessions/SessionInfo.jsx`](../../web/frontend/src/pages/c2-sessions/SessionInfo.jsx) — Semi：`Button`、`Space`、`Typography.Text`；共享：`JsonViewer`、`KeyValueList`、`SectionCard`
- [`c2-sessions/SessionTasks.jsx`](../../web/frontend/src/pages/c2-sessions/SessionTasks.jsx) — Semi：`Button`、`Space`、`Tag`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`c2-sessions/SessionTerminal.jsx`](../../web/frontend/src/pages/c2-sessions/SessionTerminal.jsx) — Semi：`Button`、`Input`、`Space`、`Tag`；提示与确认函数：`toastError`、`toastWarning`
- [`c2-sessions/components/c2-shared.jsx`](../../web/frontend/src/pages/c2-sessions/components/c2-shared.jsx) — Semi：`Button`、`Space`、`Typography.Text`
- [`c2-sessions/index.jsx`](../../web/frontend/src/pages/c2-sessions/index.jsx) — Semi：`Button`、`Checkbox`、`Empty`、`Input`、`Select`、`Spin`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`c2-tasks/CreateTaskModal.jsx`](../../web/frontend/src/pages/c2-tasks/CreateTaskModal.jsx) — Semi：`Button`、`Form`、`Form.Input`、`Form.Select`、`Space`、`Typography.Text`；共享：`Drawer`
- [`c2-tasks/index.jsx`](../../web/frontend/src/pages/c2-tasks/index.jsx) — Semi：`Button`、`Input`、`Select`、`Space`、`Tag`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`chat-files/PreviewDrawer.jsx`](../../web/frontend/src/pages/chat-files/PreviewDrawer.jsx) — 共享：`CopyButton`、`ErrorBanner`；Fluid：`Button`、`FluidDrawer`、`Loading`；提示与确认函数：`toastError`
- [`chat-files/index.jsx`](../../web/frontend/src/pages/chat-files/index.jsx) — 共享：`ErrorBanner`、`PageHeader`、`SectionCard`；Fluid：`Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`Input`、`OverflowText`、`RefreshButton`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`；原生：`input`；提示与确认函数：`toastError`、`toastSuccess`、`toastWarning`、`useFluidConfirmation`
- [`chat/ChatHeader.jsx`](../../web/frontend/src/pages/chat/ChatHeader.jsx) — Fluid：`Button`、`DisplayBadge`、`RefreshButton`
- [`chat/ChatSettings.jsx`](../../web/frontend/src/pages/chat/ChatSettings.jsx) — Semi：`Button`、`Dropdown`、`RadioGroup`、`Select`、`SideSheet`、`Slider`、`Spin`、`TextArea`、`Typography.Text`；共享：`ErrorBanner`；提示与确认函数：`toastError`
- [`chat/Composer.jsx`](../../web/frontend/src/pages/chat/Composer.jsx) — Semi：`Banner`、`Button`、`Popover`、`Select`、`Tag`、`TextArea`、`Tooltip`、`Typography.Text`；原生：`input`
- [`chat/ConversationList.jsx`](../../web/frontend/src/pages/chat/ConversationList.jsx) — 共享：`ErrorBanner`；Fluid：`Button`、`Checkbox`、`CompactPagination`、`ConfirmationPopover`、`Input`、`RefreshButton`、`SearchField`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`、`SkeletonParagraph`、`Tooltip`；原生：`button`、`form`
- [`chat/HitlCard.jsx`](../../web/frontend/src/pages/chat/HitlCard.jsx) — Semi：`Button`、`Card`、`Collapse`、`Collapse.Panel`、`Input`、`Space`、`Tag`、`Typography.Text`
- [`chat/HitlDock.jsx`](../../web/frontend/src/pages/chat/HitlDock.jsx) — Semi：`Button`、`Typography.Text`
- [`chat/MessageList.jsx`](../../web/frontend/src/pages/chat/MessageList.jsx) — Semi：`Avatar`、`Button`、`Empty`、`Tag`、`Tooltip`、`Typography.Paragraph`、`Typography.Text`；共享：`CopyButton`、`ErrorBanner`；Fluid：`InlineLoading`
- [`chat/PlanTasksSheet.jsx`](../../web/frontend/src/pages/chat/PlanTasksSheet.jsx) — Semi：`Button`、`Empty`、`SideSheet`、`Tag`、`Typography.Text`；Fluid：`ProgressTrack`
- [`chat/TurnBody.jsx`](../../web/frontend/src/pages/chat/TurnBody.jsx) — Semi：`Collapse`、`Collapse.Panel`、`Tag`、`Typography.Text`；共享：`JsonViewer`、`MarkdownView`；原生：`button`、`details`、`summary`
- [`chat/index.jsx`](../../web/frontend/src/pages/chat/index.jsx) — Semi：`Button`、`Collapse`、`Collapse.Panel`、`Typography.Text`；Fluid：`FluidDrawer`、`ProgressTrack`；提示与确认函数：`toastError`、`toastSuccess`、`toastWarning`
- [`chat/useAgentRun.js`](../../web/frontend/src/pages/chat/useAgentRun.js) — 提示与确认函数：`toastSuccess`、`toastWarning`
- [`chat/useConversationActions.js`](../../web/frontend/src/pages/chat/useConversationActions.js) — 提示与确认函数：`toastError`、`toastSuccess`、`toastWarning`、`useFluidConfirmation`
- [`dashboard/index.jsx`](../../web/frontend/src/pages/dashboard/index.jsx) — Semi：`Banner`、`Button`、`Space`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`、`SeverityTag`、`StatGrid`；Fluid：`Button`、`LoadingOverlay`、`LoadingStatus`、`ProgressTrack`
- [`dashboard/vulnerability-overview.jsx`](../../web/frontend/src/pages/dashboard/vulnerability-overview.jsx) — Semi：`Banner`、`Select`、`Tag`；共享：`SectionCard`；Fluid：`ProgressTrack`；原生：`button`
- [`deep-assessments/AcceptanceTab.jsx`](../../web/frontend/src/pages/deep-assessments/AcceptanceTab.jsx) — Semi：`Button`、`Checkbox`、`Input`、`Select`、`Space`、`Tag`、`TextArea`、`Typography.Paragraph`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`SectionCard`、`StatGrid`；Fluid：`ProgressTrack`；提示与确认函数：`toastError`、`toastSuccess`
- [`deep-assessments/AssetsTab.jsx`](../../web/frontend/src/pages/deep-assessments/AssetsTab.jsx) — Semi：`Button`、`Input`、`Space`、`Tag`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`SectionCard`、`StatGrid`；提示与确认函数：`toastError`、`toastSuccess`
- [`deep-assessments/CreateDrawer.jsx`](../../web/frontend/src/pages/deep-assessments/CreateDrawer.jsx) — Semi：`Banner`、`Button`、`Form`、`Form.Input`、`Form.InputNumber`、`Form.Select`、`Form.Slot`、`Form.Switch`、`Form.TextArea`、`Spin`、`Typography.Text`；共享：`Drawer`、`ErrorBanner`；提示与确认函数：`toastError`、`toastSuccess`
- [`deep-assessments/EvidenceTab.jsx`](../../web/frontend/src/pages/deep-assessments/EvidenceTab.jsx) — Semi：`Button`、`Input`、`InputNumber`、`Select`、`Space`、`Tag`、`Typography.Paragraph`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`SectionCard`、`StatusTag`；提示与确认函数：`toastWarning`
- [`deep-assessments/FactsTab.jsx`](../../web/frontend/src/pages/deep-assessments/FactsTab.jsx) — Semi：`Button`、`Select`、`Space`、`Tag`、`Typography.Paragraph`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`SectionCard`
- [`deep-assessments/FindingsTab.jsx`](../../web/frontend/src/pages/deep-assessments/FindingsTab.jsx) — Semi：`Button`、`Space`、`Tag`、`Typography.Paragraph`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`SectionCard`、`SeverityTag`；提示与确认函数：`toastError`
- [`deep-assessments/GraphBrief.jsx`](../../web/frontend/src/pages/deep-assessments/GraphBrief.jsx) — Semi：`Button`、`Tag`、`Typography.Paragraph`、`Typography.Text`；原生：`details`、`summary`
- [`deep-assessments/GraphCanvas.jsx`](../../web/frontend/src/pages/deep-assessments/GraphCanvas.jsx) — 共享：`GraphNodeCard`；提示与确认函数：`toastError`
- [`deep-assessments/GraphTab.jsx`](../../web/frontend/src/pages/deep-assessments/GraphTab.jsx) — Semi：`Button`、`Empty`、`RadioGroup`、`Select`、`Space`、`Switch`、`Tag`、`Typography.Paragraph`、`Typography.Text`；共享：`ErrorBanner`、`GraphNodeIcon`、`JsonViewer`、`KeyValueList`、`SectionCard`；提示与确认函数：`toastError`
- [`deep-assessments/IntentsTab.jsx`](../../web/frontend/src/pages/deep-assessments/IntentsTab.jsx) — Semi：`Button`、`Select`、`Space`、`Tag`、`Typography.Paragraph`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`KeyValueList`、`SectionCard`、`StatusTag`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`deep-assessments/List.jsx`](../../web/frontend/src/pages/deep-assessments/List.jsx) — Semi：`Button`、`Input`、`RadioGroup`、`Select`、`Space`、`Typography.Text`；共享：`DataTable`、`ErrorBanner`、`PageHeader`、`SectionCard`、`StatusTag`；Fluid：`ProgressTrack`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`deep-assessments/OverviewTab.jsx`](../../web/frontend/src/pages/deep-assessments/OverviewTab.jsx) — Semi：`Button`、`Empty`、`Space`、`Switch`、`Tag`、`Timeline`、`Timeline.Item`、`Typography.Paragraph`、`Typography.Text`；共享：`ErrorBanner`、`KeyValueList`、`SectionCard`、`StatGrid`
- [`deep-assessments/ProgressQuestions.jsx`](../../web/frontend/src/pages/deep-assessments/ProgressQuestions.jsx) — Semi：`Button`、`TextArea`、`Typography.Paragraph`、`Typography.Text`；共享：`Drawer`、`ErrorBanner`；原生：`form`
- [`deep-assessments/ReportTab.jsx`](../../web/frontend/src/pages/deep-assessments/ReportTab.jsx) — Semi：`Button`、`Empty`、`Space`；共享：`CopyButton`、`ErrorBanner`、`MarkdownView`、`SectionCard`；提示与确认函数：`toastError`、`toastSuccess`
- [`deep-assessments/SurfaceItems.jsx`](../../web/frontend/src/pages/deep-assessments/SurfaceItems.jsx) — Semi：`Button`、`Form`、`Form.Input`、`Form.RadioGroup`、`Space`、`Tag`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`SectionCard`；提示与确认函数：`toastSuccess`
- [`deep-assessments/Workbench.jsx`](../../web/frontend/src/pages/deep-assessments/Workbench.jsx) — Semi：`Banner`、`Button`、`Space`、`Tabs`、`TextArea`、`Typography.Text`；共享：`Drawer`、`ErrorBanner`、`PageHeader`、`StatusTag`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`、`toastWarning`
- [`deep-assessments/index.jsx`](../../web/frontend/src/pages/deep-assessments/index.jsx) — Semi：`Empty`
- [`hitl/index.jsx`](../../web/frontend/src/pages/hitl/index.jsx) — Semi：`Badge`、`Banner`、`Button`、`Space`、`Tabs`、`Tabs.TabPane`、`Typography.Text`；共享：`PageHeader`
- [`hitl/logs-panel.jsx`](../../web/frontend/src/pages/hitl/logs-panel.jsx) — Semi：`Button`、`Select`、`Space`、`Tag`、`Typography.Text`；共享：`CopyButton`、`ErrorBanner`、`JsonViewer`、`KeyValueList`；Fluid：`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`InlineLoading`、`SearchField`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`hitl/pending-panel.jsx`](../../web/frontend/src/pages/hitl/pending-panel.jsx) — Semi：`Button`、`Empty`、`Input`、`Pagination`、`Space`、`Spin`、`Tag`、`TextArea`、`Typography.Text`；共享：`CopyButton`、`ErrorBanner`、`JsonViewer`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`、`toastWarning`
- [`hitl/strategy-panel.jsx`](../../web/frontend/src/pages/hitl/strategy-panel.jsx) — Semi：`Button`、`Input`、`Radio`、`RadioGroup`、`Select`、`Space`、`Tag`、`TextArea`、`Typography.Text`；共享：`ErrorBanner`、`KeyValueList`、`SectionCard`；提示与确认函数：`toastError`、`toastSuccess`
- [`hitl/whitelist-panel.jsx`](../../web/frontend/src/pages/hitl/whitelist-panel.jsx) — Semi：`Button`、`Space`、`Tag`、`TextArea`、`Typography.Text`；共享：`ErrorBanner`、`SectionCard`；提示与确认函数：`toastError`、`toastSuccess`
- [`info-collect/components/FofaParseModal.jsx`](../../web/frontend/src/pages/info-collect/components/FofaParseModal.jsx) — Semi：`Banner`、`Button`、`Space`、`Spin`、`TextArea`、`Typography.Text`；共享：`Drawer`、`ErrorBanner`
- [`info-collect/components/FofaResultTable.jsx`](../../web/frontend/src/pages/info-collect/components/FofaResultTable.jsx) — Semi：`Button`、`Typography.Text`；共享：`DataTable`；原生：`a`
- [`info-collect/index.jsx`](../../web/frontend/src/pages/info-collect/index.jsx) — Semi：`Banner`、`Button`、`Empty`、`Input`、`InputNumber`、`Pagination`、`Select`、`SideSheet`、`Space`、`Switch`、`TextArea`、`Typography.Text`；共享：`ErrorBanner`、`JsonViewer`、`KeyValueList`、`PageHeader`、`SectionCard`；提示与确认函数：`toastError`、`toastSuccess`、`toastWarning`
- [`knowledge-management/KnowledgeBodyField.jsx`](../../web/frontend/src/pages/knowledge-management/KnowledgeBodyField.jsx) — Fluid：`Textarea`
- [`knowledge-management/index.jsx`](../../web/frontend/src/pages/knowledge-management/index.jsx) — Semi：`Button`、`Form`、`Form.Input`、`Space`、`Typography.Text`；共享：`ErrorBanner`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard`、`StatGrid`；Fluid：`Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`FormFields`、`FormInput`、`RecordActions`、`RefreshButton`、`SearchField`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`；提示与确认函数：`toastError`、`toastSuccess`、`useFluidConfirmation`
- [`knowledge-retrieval-logs/index.jsx`](../../web/frontend/src/pages/knowledge-retrieval-logs/index.jsx) — 共享：`ErrorBanner`、`JsonViewer`、`KeyValueList`、`PageHeader`、`SectionCard`；Fluid：`Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`Input`、`OverflowText`、`RefreshButton`、`SearchField`；提示与确认函数：`toastError`、`toastSuccess`、`useFluidConfirmation`
- [`mcp-management/external-mcp.jsx`](../../web/frontend/src/pages/mcp-management/external-mcp.jsx) — Semi：`Banner`、`Button`、`Space`、`Tag`、`TextArea`、`Typography.Text`；共享：`CopyButton`、`Drawer`、`ErrorBanner`、`SectionCard`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`mcp-management/index.jsx`](../../web/frontend/src/pages/mcp-management/index.jsx) — Semi：`Button`、`Space`；共享：`ErrorBanner`、`PageHeader`、`StatGrid`
- [`mcp-management/tools-panel.jsx`](../../web/frontend/src/pages/mcp-management/tools-panel.jsx) — Semi：`Button`、`Checkbox`、`Input`、`Select`、`Space`、`Switch`、`Tag`、`Typography.Text`；共享：`DataTable`、`ErrorBanner`、`SectionCard`；提示与确认函数：`toastError`、`toastSuccess`
- [`mcp-monitor/detail.jsx`](../../web/frontend/src/pages/mcp-monitor/detail.jsx) — Semi：`Banner`、`Button`、`Space`、`Typography.Text`；共享：`CopyButton`、`ErrorBanner`、`JsonViewer`、`KeyValueList`；Fluid：`FluidDrawer`、`InlineLoading`
- [`mcp-monitor/executions.jsx`](../../web/frontend/src/pages/mcp-monitor/executions.jsx) — Semi：`Button`、`Select`、`Space`、`Tag`；共享：`ErrorBanner`；Fluid：`Button`、`DisplayBadge`、`FluidDataTable`、`SearchField`
- [`mcp-monitor/index.jsx`](../../web/frontend/src/pages/mcp-monitor/index.jsx) — Semi：`Button`、`Modal`、`Space`、`TextArea`；共享：`PageHeader`、`SectionCard`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`、`toastWarning`
- [`mcp-monitor/stats.jsx`](../../web/frontend/src/pages/mcp-monitor/stats.jsx) — 共享：`SectionCard`、`StatGrid`；Fluid：`DisplayBadge`、`FluidDataTable`；原生：`button`
- [`mcp-monitor/timeline.jsx`](../../web/frontend/src/pages/mcp-monitor/timeline.jsx) — Semi：`Select`；共享：`ErrorBanner`、`SectionCard`、`StatCard`
- [`platform-rbac/ResourceGrant.jsx`](../../web/frontend/src/pages/platform-rbac/ResourceGrant.jsx) — Semi：`Button`、`Form`、`Form.Slot`、`Form.TextArea`、`Input`、`Space`、`Typography.Text`；共享：`DrawerFormSelect`、`DrawerSelect`、`ErrorBanner`；Fluid：`FluidDrawer`；提示与确认函数：`toastSuccess`
- [`platform-rbac/index.jsx`](../../web/frontend/src/pages/platform-rbac/index.jsx) — Semi：`Checkbox`、`Form`、`Form.Input`、`Form.Slot`、`Form.Switch`、`Typography.Text`；共享：`DrawerFormSelect`、`ErrorBanner`、`PageHeader`、`SectionCard`；Fluid：`Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`Input`、`RecordActions`、`Tabs`、`TabsItem`、`TabsPanel`；提示与确认函数：`toastError`、`toastSuccess`、`useFluidConfirmation`
- [`projects/conversations-panel.jsx`](../../web/frontend/src/pages/projects/conversations-panel.jsx) — Semi：`Button`、`Space`；共享：`ErrorBanner`、`SectionCard`；Fluid：`DisplayBadge`、`FluidDataTable`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`、`useFluidConfirmation`
- [`projects/detail.jsx`](../../web/frontend/src/pages/projects/detail.jsx) — Semi：`Button`、`Space`；共享：`ErrorBanner`、`SectionCard`、`StatGrid`；Fluid：`DisplayBadge`、`RefreshButton`、`TabsPanel`、`UnderlinedTabs`
- [`projects/fact-detail.jsx`](../../web/frontend/src/pages/projects/fact-detail.jsx) — Semi：`Button`、`Empty`、`Space`、`Tag`、`Typography.Paragraph`、`Typography.Text`；共享：`ErrorBanner`、`KeyValueList`、`MarkdownView`；Fluid：`FluidDrawer`
- [`projects/fact-form.jsx`](../../web/frontend/src/pages/projects/fact-form.jsx) — Semi：`Checkbox`、`Input`、`TextArea`、`Typography.Text`；共享：`DrawerSelect`；Fluid：`FluidDrawer`；提示与确认函数：`toastError`、`toastSuccess`
- [`projects/fact-graph-canvas.jsx`](../../web/frontend/src/pages/projects/fact-graph-canvas.jsx) — 共享：`GraphNodeCard`、`GraphNodeIcon`
- [`projects/fact-graph.jsx`](../../web/frontend/src/pages/projects/fact-graph.jsx) — Semi：`Button`、`Checkbox`、`Empty`、`Input`、`Select`、`Space`、`Spin`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`GraphNodeIcon`、`SectionCard`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`projects/facts-panel.jsx`](../../web/frontend/src/pages/projects/facts-panel.jsx) — Semi：`Button`、`Checkbox`、`Input`、`Select`、`Space`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`SectionCard`；Fluid：`Button`、`ConfirmationPopover`、`FluidDataTable`；原生：`button`；提示与确认函数：`toastError`、`toastSuccess`、`useFluidConfirmation`
- [`projects/index.jsx`](../../web/frontend/src/pages/projects/index.jsx) — Semi：`Tag`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid`；Fluid：`Button`、`CompactPagination`、`DisplayBadge`、`FluidDataTable`、`Input`、`RefreshButton`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`；原生：`button`；提示与确认函数：`toastError`、`toastSuccess`、`useFluidConfirmation`
- [`projects/project-form.jsx`](../../web/frontend/src/pages/projects/project-form.jsx) — Semi：`Form`；共享：`ErrorBanner`；Fluid：`FluidDrawer`、`Input`、`Textarea`；提示与确认函数：`toastSuccess`
- [`projects/settings-panel.jsx`](../../web/frontend/src/pages/projects/settings-panel.jsx) — Semi：`Button`、`Select`、`Space`、`TextArea`、`Typography.Text`；共享：`SectionCard`；Fluid：`Input`、`RecordSwitch`、`SectionSeparator`、`Textarea`；提示与确认函数：`toastError`、`toastSuccess`、`useFluidConfirmation`
- [`roles-management/index.jsx`](../../web/frontend/src/pages/roles-management/index.jsx) — Semi：`Button`、`Space`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`；Fluid：`Button`、`DisplayBadge`、`FluidDataTable`、`OverflowText`、`RefreshButton`、`SearchField`；提示与确认函数：`toastError`、`toastSuccess`、`useFluidConfirmation`
- [`roles-management/role-editor-drawer.jsx`](../../web/frontend/src/pages/roles-management/role-editor-drawer.jsx) — Semi：`Banner`、`Button`、`Checkbox`、`Empty`、`Input`、`Pagination`、`Radio`、`RadioGroup`、`Select`、`Space`、`Spin`、`Switch`、`Tag`、`TextArea`、`Typography.Text`；共享：`Drawer`；提示与确认函数：`toastError`、`toastSuccess`
- [`settings/SettingsTabs.jsx`](../../web/frontend/src/pages/settings/SettingsTabs.jsx) — Fluid：`DropdownContent`、`DropdownMenu`、`DropdownTrigger`、`MenuItem`；Base UI：`DirectionProvider`、`Tabs.List`、`Tabs.Panel`、`Tabs.Root`、`Tabs.Tab`
- [`settings/index.jsx`](../../web/frontend/src/pages/settings/index.jsx) — 共享：`PageHeader`
- [`settings/sections/AppearanceSection.jsx`](../../web/frontend/src/pages/settings/sections/AppearanceSection.jsx) — 共享：`SectionCard`；Fluid：`DisplayBadge`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`
- [`settings/sections/AuditSection.jsx`](../../web/frontend/src/pages/settings/sections/AuditSection.jsx) — Semi：`Button`、`DatePicker`、`Space`；共享：`ErrorBanner`、`JsonViewer`、`KeyValueList`、`SectionCard`、`StatGrid`；Fluid：`Button`、`DisplayBadge`、`FluidDataTable`、`FluidDrawer`、`Input`、`ReadOnlyWarning`、`RefreshButton`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`、`Tooltip`；提示与确认函数：`toastError`、`toastSuccess`；Base UI：`DirectionProvider`
- [`settings/sections/BasicSection.jsx`](../../web/frontend/src/pages/settings/sections/BasicSection.jsx) — Semi：`Banner`、`Button`、`Collapse`、`Collapse.Panel`、`Space`、`Tag`、`TextArea`、`Typography.Paragraph`；共享：`CopyButton`、`ErrorBanner`、`JsonViewer`、`KeyValueList`、`SectionCard`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`、`toastWarning`
- [`settings/sections/ModelsSection.jsx`](../../web/frontend/src/pages/settings/sections/ModelsSection.jsx) — 共享：`ErrorBanner`
- [`settings/sections/ProbePanel.jsx`](../../web/frontend/src/pages/settings/sections/ProbePanel.jsx) — Semi：`Banner`、`Button`、`Collapse`、`Collapse.Panel`、`Input`、`Select`、`Space`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`KeyValueList`、`SectionCard`；提示与确认函数：`toastSuccess`
- [`settings/sections/StorageActionButton.jsx`](../../web/frontend/src/pages/settings/sections/StorageActionButton.jsx) — Fluid：`Button`
- [`settings/sections/StorageSection.jsx`](../../web/frontend/src/pages/settings/sections/StorageSection.jsx) — 共享：`ErrorBanner`、`KeyValueList`、`SectionCard`；Fluid：`Banner`、`BannerTitle`、`FluidDataTable`、`Input`、`RecordSwitch`、`RefreshButton`、`Tooltip`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`settings/sections/TokenUsageSection.jsx`](../../web/frontend/src/pages/settings/sections/TokenUsageSection.jsx) — Semi：`Space`；共享：`ErrorBanner`、`SectionCard`、`StatGrid`；Fluid：`Button`、`DisplayBadge`、`FluidDataTable`、`Input`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`；Base UI：`Combobox.Clear`、`Combobox.Empty`、`Combobox.Input`、`Combobox.InputGroup`、`Combobox.Item`、`Combobox.ItemIndicator`、`Combobox.List`、`Combobox.Popup`、`Combobox.Portal`、`Combobox.Positioner`、`Combobox.Root`、`Combobox.Trigger`
- [`settings/sections/ToolsPanel.jsx`](../../web/frontend/src/pages/settings/sections/ToolsPanel.jsx) — Semi：`Button`、`Input`、`Select`、`SideSheet`、`Space`、`Switch`、`Tag`、`Tooltip`、`Typography.Text`；共享：`DataTable`、`ErrorBanner`、`JsonViewer`、`SectionCard`；提示与确认函数：`toastError`、`toastSuccess`
- [`settings/sections/UpdateSection.jsx`](../../web/frontend/src/pages/settings/sections/UpdateSection.jsx) — Semi：`Banner`、`Button`、`Input`、`Space`、`Typography.Text`；共享：`ErrorBanner`、`KeyValueList`、`SectionCard`；Fluid：`Banner`、`DisplayBadge`、`RecordTimeline`、`RefreshButton`；原生：`form`；提示与确认函数：`toastSuccess`、`toastWarning`
- [`settings/sections/appearance/radio-group.tsx`](../../web/frontend/src/pages/settings/sections/appearance/radio-group.tsx) — Fluid：`FluidHoverHighlight`、`SizeProvider`；Base UI：`Radio.Root`、`RadioGroup`
- [`settings/sections/common.jsx`](../../web/frontend/src/pages/settings/sections/common.jsx) — Fluid：`Banner`、`BannerTitle`、`SkeletonParagraph`
- [`skills-management/index.jsx`](../../web/frontend/src/pages/skills-management/index.jsx) — Semi：`Form`；共享：`ErrorBanner`、`KeyValueList`、`MarkdownView`、`PageHeader`、`SectionCard`；Fluid：`Button`、`FluidDataTable`、`FluidDrawer`、`FormFields`、`FormInput`、`FormTextarea`、`OverflowText`、`RefreshButton`、`SearchField`、`Textarea`；提示与确认函数：`toastError`、`toastSuccess`、`useFluidConfirmation`
- [`skills-monitor/index.jsx`](../../web/frontend/src/pages/skills-monitor/index.jsx) — Semi：`Button`、`Space`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid`；Fluid：`FluidDataTable`、`RefreshButton`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`tasks/index.jsx`](../../web/frontend/src/pages/tasks/index.jsx) — Semi：`Button`、`Input`、`Select`、`Space`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid`；Fluid：`FluidDataTable`、`ProgressTrack`、`TabsPanel`、`UnderlinedTabs`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`tasks/live-tasks.jsx`](../../web/frontend/src/pages/tasks/live-tasks.jsx) — Semi：`Button`、`Space`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`SectionCard`；Fluid：`FluidDataTable`
- [`tasks/queue-detail.jsx`](../../web/frontend/src/pages/tasks/queue-detail.jsx) — Semi：`Button`、`SideSheet`、`Space`、`Tag`、`TextArea`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`KeyValueList`、`MarkdownView`；Fluid：`ProgressTrack`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`tasks/queue-form.jsx`](../../web/frontend/src/pages/tasks/queue-form.jsx) — Semi：`Checkbox`、`Input`、`Select`、`TextArea`、`Typography.Text`；共享：`Drawer`；提示与确认函数：`toastError`、`toastSuccess`
- [`tool-guard/RuleCard.jsx`](../../web/frontend/src/pages/tool-guard/RuleCard.jsx) — Semi：`Button`、`Input`、`Space`、`Switch`、`TextArea`、`Typography.Text`
- [`tool-guard/TestPanel.jsx`](../../web/frontend/src/pages/tool-guard/TestPanel.jsx) — Semi：`Banner`、`Button`、`Input`、`Space`、`Tag`、`TextArea`、`Typography.Text`；共享：`ErrorBanner`
- [`tool-guard/index.jsx`](../../web/frontend/src/pages/tool-guard/index.jsx) — Semi：`Button`、`Collapse`、`Collapse.Panel`、`Space`、`Switch`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`vulnerabilities/DetailDrawer.jsx`](../../web/frontend/src/pages/vulnerabilities/DetailDrawer.jsx) — Semi：`Button`、`Collapse`、`Collapse.Panel`、`Radio`、`RadioGroup`、`SideSheet`、`Space`、`Spin`、`Tabs`、`Tabs.TabPane`、`Timeline`、`Timeline.Item`、`Typography.Paragraph`、`Typography.Text`；共享：`CopyButton`、`ErrorBanner`、`KeyValueList`、`MarkdownView`、`SeverityTag`、`StatusTag`；Fluid：`FluidDrawer`；提示与确认函数：`toastError`、`toastSuccess`
- [`vulnerabilities/EditModal.jsx`](../../web/frontend/src/pages/vulnerabilities/EditModal.jsx) — Semi：`Form`、`Form.Input`、`Form.TextArea`、`Spin`、`Typography.Text`；共享：`DrawerFormSelect`；Fluid：`FluidDrawer`；提示与确认函数：`toastError`
- [`vulnerabilities/FilterBar.jsx`](../../web/frontend/src/pages/vulnerabilities/FilterBar.jsx) — Semi：`Button`、`Input`、`Select`
- [`vulnerabilities/GroupNavigator.jsx`](../../web/frontend/src/pages/vulnerabilities/GroupNavigator.jsx) — Semi：`Input`、`Spin`、`Tag`、`Tree`、`Typography.Text`
- [`vulnerabilities/List.jsx`](../../web/frontend/src/pages/vulnerabilities/List.jsx) — Semi：`Button`、`Select`、`Tag`、`Typography.Text`；共享：`SeverityTag`、`StatusTag`；Fluid：`FluidDataTable`
- [`vulnerabilities/RetestModal.jsx`](../../web/frontend/src/pages/vulnerabilities/RetestModal.jsx) — Semi：`Form`、`Form.TextArea`、`Typography.Text`；共享：`Drawer`、`ErrorBanner`
- [`vulnerabilities/index.jsx`](../../web/frontend/src/pages/vulnerabilities/index.jsx) — Semi：`Button`、`RadioGroup`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`、`toastWarning`
- [`webshell/AiTab.jsx`](../../web/frontend/src/pages/webshell/AiTab.jsx) — Semi：`Button`、`Empty`、`Spin`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`MarkdownView`；原生：`button`
- [`webshell/ConnectionForm.jsx`](../../web/frontend/src/pages/webshell/ConnectionForm.jsx) — Semi：`Button`、`Form`、`Form.Input`、`Form.Select`、`Space`、`Typography.Text`；共享：`Drawer`；提示与确认函数：`toastError`、`toastSuccess`、`toastWarning`
- [`webshell/FilesTab.jsx`](../../web/frontend/src/pages/webshell/FilesTab.jsx) — Semi：`Button`、`Input`、`Space`、`Tag`、`TextArea`、`Typography.Text`；共享：`DataTable`、`Drawer`、`ErrorBanner`、`JsonViewer`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`、`toastWarning`
- [`webshell/HistoryTab.jsx`](../../web/frontend/src/pages/webshell/HistoryTab.jsx) — Semi：`Button`、`Space`、`Typography.Text`；共享：`CopyButton`、`DataTable`；提示与确认函数：`confirmAction`
- [`webshell/TerminalTab.jsx`](../../web/frontend/src/pages/webshell/TerminalTab.jsx) — Semi：`Button`、`Input`、`Space`、`Tag`；提示与确认函数：`toastError`、`toastSuccess`、`toastWarning`
- [`webshell/index.jsx`](../../web/frontend/src/pages/webshell/index.jsx) — Semi：`Button`、`Empty`、`Input`、`Space`、`Spin`、`Tabs`、`Tag`、`TextArea`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`、`toastWarning`
- [`workflows/index.jsx`](../../web/frontend/src/pages/workflows/index.jsx) — Semi：`Button`、`Input`、`Space`、`Switch`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`PageHeader`、`SectionCard`、`StatGrid`；Fluid：`FluidDataTable`、`TabsPanel`、`UnderlinedTabs`；原生：`button`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`workflows/package-import.jsx`](../../web/frontend/src/pages/workflows/package-import.jsx) — Semi：`Banner`、`Button`、`Checkbox`、`Input`、`Radio`、`RadioGroup`、`Space`、`Tag`、`TextArea`、`Typography.Paragraph`、`Typography.Text`；共享：`Drawer`、`KeyValueList`；原生：`input`；提示与确认函数：`toastSuccess`
- [`workflows/run-detail.jsx`](../../web/frontend/src/pages/workflows/run-detail.jsx) — Semi：`Button`、`Space`、`Tag`、`TextArea`、`Typography.Text`；共享：`ErrorBanner`、`JsonViewer`、`KeyValueList`；Fluid：`FluidDrawer`、`RecordTimeline`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`workflows/runs-panel.jsx`](../../web/frontend/src/pages/workflows/runs-panel.jsx) — Semi：`Button`、`Space`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`SectionCard`；Fluid：`FluidDataTable`
- [`workflows/workflow-detail.jsx`](../../web/frontend/src/pages/workflows/workflow-detail.jsx) — Semi：`Button`、`Space`、`Tag`、`Typography.Text`；共享：`ErrorBanner`、`JsonViewer`、`KeyValueList`；Fluid：`FluidDataTable`、`FluidDrawer`；提示与确认函数：`confirmAction`、`toastError`、`toastSuccess`
- [`workflows/workflow-form.jsx`](../../web/frontend/src/pages/workflows/workflow-form.jsx) — Semi：`Banner`、`Button`、`Checkbox`、`Input`、`InputNumber`、`Space`、`TextArea`、`Typography.Text`；共享：`Drawer`；提示与确认函数：`toastError`、`toastSuccess`

### 公共外壳与共享组件内部使用的控件

每个位置单独列出直接使用的控件。页面通过外壳或公共组件继承的实现不重复计入页面表格；本清单不包括第三方组件的内部源码。

- [`App.jsx`](../../web/frontend/src/App.jsx) — Fluid：`FluidConfirmationProvider`、`Loading`、`StatusPage`
- [`components/fluid/Button.tsx`](../../web/frontend/src/components/fluid/Button.tsx) — Fluid：`Button`
- [`components/fluid/CompactPagination.jsx`](../../web/frontend/src/components/fluid/CompactPagination.jsx) — Fluid：`Button`
- [`components/fluid/Confirmation.jsx`](../../web/frontend/src/components/fluid/Confirmation.jsx) — Fluid：`Button`、`Dialog`、`DialogFooter`、`DialogHeader`；Radix UI：`DialogPrimitive.Content`、`DialogPrimitive.Description`、`DialogPrimitive.Overlay`、`DialogPrimitive.Portal`、`DialogPrimitive.Title`
- [`components/fluid/ConfirmationPopover.jsx`](../../web/frontend/src/components/fluid/ConfirmationPopover.jsx) — Fluid：`Button`；Base UI：`Popover.Close`、`Popover.Popup`、`Popover.Portal`、`Popover.Positioner`、`Popover.Root`、`Popover.Title`、`Popover.Trigger`
- [`components/fluid/DisplayBadge.jsx`](../../web/frontend/src/components/fluid/DisplayBadge.jsx) — Fluid：`Badge`
- [`components/fluid/Drawer.jsx`](../../web/frontend/src/components/fluid/Drawer.jsx) — Fluid：`Button`、`Dialog`、`DialogFooter`、`DialogHeader`、`DrawerPopupContainerContext.Provider`、`TooltipPortalContainer`；Radix UI：`DialogPrimitive.Content`、`DialogPrimitive.Overlay`、`DialogPrimitive.Portal`
- [`components/fluid/FluidDataTable.jsx`](../../web/frontend/src/components/fluid/FluidDataTable.jsx) — Fluid：`Checkbox`、`FluidPagination`、`RefreshButton`、`Skeleton`、`Table`、`TableBody`、`TableCell`、`TableEmpty`、`TableHead`、`TableHeader`、`TableRow`
- [`components/fluid/FluidPagination.jsx`](../../web/frontend/src/components/fluid/FluidPagination.jsx) — Fluid：`Button`、`Select`、`SelectContent`、`SelectItem`、`SelectTrigger`；原生：`input`；Base UI：`Popover.Popup`、`Popover.Portal`、`Popover.Positioner`、`Popover.Root`、`Popover.Trigger`
- [`components/fluid/FluidToast.jsx`](../../web/frontend/src/components/fluid/FluidToast.jsx) — Fluid：`Banner`、`BannerTitle`
- [`components/fluid/OverflowText.jsx`](../../web/frontend/src/components/fluid/OverflowText.jsx) — Fluid：`Tooltip`
- [`components/fluid/PageFeedback.jsx`](../../web/frontend/src/components/fluid/PageFeedback.jsx) — Fluid：`Skeleton`
- [`components/fluid/ReadOnlyWarning.jsx`](../../web/frontend/src/components/fluid/ReadOnlyWarning.jsx) — Fluid：`Banner`、`BannerTitle`
- [`components/fluid/RefreshButton.jsx`](../../web/frontend/src/components/fluid/RefreshButton.jsx) — Fluid：`Button`
- [`components/fluid/SectionSeparator.jsx`](../../web/frontend/src/components/fluid/SectionSeparator.jsx) — Fluid：`FieldSeparator`
- [`components/fluid/SkeletonParagraph.jsx`](../../web/frontend/src/components/fluid/SkeletonParagraph.jsx) — Fluid：`Skeleton`
- [`components/fluid/UnderlinedTabs.jsx`](../../web/frontend/src/components/fluid/UnderlinedTabs.jsx) — Fluid：`Tabs`、`TabsItem`
- [`components/fluid/forms/CompactSwitch.jsx`](../../web/frontend/src/components/fluid/forms/CompactSwitch.jsx) — 原生：`button`；Base UI：`Switch.Root`、`Switch.Thumb`
- [`components/fluid/forms/DrawerSelect.jsx`](../../web/frontend/src/components/fluid/forms/DrawerSelect.jsx) — Semi：`Form.Select`、`Select`
- [`components/fluid/forms/SearchField.jsx`](../../web/frontend/src/components/fluid/forms/SearchField.jsx) — Fluid：`Button`、`Input`
- [`components/fluid/forms/TextFields.jsx`](../../web/frontend/src/components/fluid/forms/TextFields.jsx) — Fluid：`Field`、`FieldError`、`FieldGroup`、`FieldLabel`、`Input`、`Textarea`
- [`components/fluid/nav/DesktopNavigation.jsx`](../../web/frontend/src/components/fluid/nav/DesktopNavigation.jsx) — Fluid：`Accordion`、`AccordionContent`、`AccordionItem`、`AccordionTrigger`、`Button`、`DropdownContent`、`DropdownMenu`、`DropdownTrigger`、`FluidHoverHighlight`、`MenuItem`、`Tooltip`
- [`components/graph-card.jsx`](../../web/frontend/src/components/graph-card.jsx) — 原生：`button`
- [`components/ui.jsx`](../../web/frontend/src/components/ui.jsx) — Semi：`Button`、`Empty`、`SideSheet`、`Table`；Fluid：`Banner`、`BannerAction`、`BannerActions`、`BannerTitle`、`Button`、`Card`、`CardContent`、`CardDescription`、`CardHeader`、`DisplayBadge`、`Skeleton`
- [`layout/AppLayout.jsx`](../../web/frontend/src/layout/AppLayout.jsx) — Semi：`Form`；Fluid：`Breadcrumb`、`BreadcrumbItem`、`BreadcrumbLink`、`BreadcrumbList`、`BreadcrumbPage`、`Button`、`DesktopNavigation`、`DropdownContent`、`DropdownLabel`、`DropdownMenu`、`DropdownSeparator`、`DropdownTrigger`、`FluidDrawer`、`FormFields`、`FormInput`、`Input`、`MenuItem`；提示与确认函数：`toastError`、`toastSuccess`；Base UI：`DirectionProvider`
- [`layout/LoginPage.jsx`](../../web/frontend/src/layout/LoginPage.jsx) — Semi：`Form`；Fluid：`Banner`、`BannerTitle`、`Button`、`Card`、`Input`
- [`layout/NotificationsBell.jsx`](../../web/frontend/src/layout/NotificationsBell.jsx) — Fluid：`Button`、`DisplayBadge`；原生：`button`；提示与确认函数：`toastError`；Base UI：`Popover.Popup`、`Popover.Portal`、`Popover.Positioner`、`Popover.Root`、`Popover.Title`、`Popover.Trigger`
- [`main.jsx`](../../web/frontend/src/main.jsx) — Semi：`ConfigProvider`；Fluid：`FluidToastHost`
