# 日志审计：开始时间和结束时间（#4 / #10）

保留 Semi 的两个日期时间输入框。日志筛选使用精确到秒的 UTC 时间，例如上海本地的 `2024-02-29 23:59:59` 对应 `2024-02-29T15:59:59.000Z`。Fluid 的官方 Base UI DatePicker 支持日历、键盘输入、清除和分钟间隔，时间输入使用 `HH:mm`。官方解析函数接受 `23:59`，遇到 `23:59:59` 返回 `null`。这次没有安装 Fluid DatePicker。

基线：`584e6b87`。在本分支的 `web/frontend` 目录运行：

```sh
npm ci --ignore-scripts --no-audit --no-fund
curl -fsSL https://www.fluidfunctionalism.com/r/base/date-picker.json -o /tmp/fluid-5211-date.json
node tests/audit-dates/check-fluid-time.mjs /tmp/fluid-5211-date.json
# 当前官方版本预期退出码为 1：不满足秒数输入要求。文件摘要改变会单独报错。
npx playwright test -c tests/audit-dates/playwright.config.mjs --repeat-each=2
```

实际结果：候选控件的秒数检查失败；现有控件的三个浏览器用例各运行两次，均通过。测试只加载审计部分，使用独立工作区的 Vite 缓存和本地端口 5211，仅模拟会话验证、审计元数据、摘要和日志列表的 GET 请求。未生成生产文件。浏览器测试覆盖日历选择、键盘填写、逐项清除、重置、闰日、上海日期跨日、纽约夏令时跳转前后、现有筛选参数和 360 像素宽度下的输入框位置。

现有行为限制：在空白结束时间输入框填写 `2023-02-29 23:59:59`，依次按下 Enter、Tab 并提交，Semi 将浏览器当前时间用作结束时间。使用固定时钟复核了这一行为；本次保留原控件。验证使用桌面 Chrome；小屏结果只涵盖视口尺寸，未测试手机系统键盘。Fluid 验证直接运行了官方解析函数，未挂载完整候选控件。

[官方文档](https://www.fluidfunctionalism.com/docs/date-picker) · [本次核对的来源和摘要](../../src/components/fluid/vendor/base/SOURCE.audit-date.json)

## Fluid Input 与官方 Calendar 组合检查（集成基线 `8dfe92b0`）

**结论：保留两个现有控件。** 在真实浏览器中，组合可以输入完整的 `yyyy-MM-dd HH:mm:ss`。键盘改变日期后，测试示例也保留了原有时间。影响用户的是时间面板：目前可以分别点击小时、分钟、秒；官方 Calendar 只选择日期，配上文字输入框后没有这三列。直接替换会让使用鼠标选择时间的用户必须手动输入。没有为此添加自定义时间面板、解析规则或生产依赖。

| 检查条件 | 现有审计输入框 | Fluid Input + Calendar 测试示例 |
| --- | --- | --- |
| 选取日期 | 四种语言中均能点击日期；聚焦日期单元格后按右方向键、Enter，输入值保持原样 | 聚焦 6 月 15 日，按方向键、Enter，可选取 16 日并保留 `23:59:58`；阿拉伯语使用左方向键 |
| 选取时分秒 | 在时间面板逐列点击 `03`、`12`、`34`，得到 `03:12:34`。时间面板切换按钮和三列选项均未获得键盘焦点；完整键盘输入可以提交 | 文字输入保留秒数；渲染后的组合没有时间面板切换按钮和三列选择列表 |
| 语言及方向 | 使用与主页面相同的 Semi 语言设置；验证开始和结束时间提示、星期文字、提交按钮、页面方向及提交后的 UTC 值 | 分别显示“2024年6月”“June 2024”“июнь 2024”“يونيو 2024”，阿拉伯语使用从右到左的方向 |
| 清除、时区和布局 | 原三个用例验证分别清除、重置、闰日、上海跨日、纽约夏令时切换及 360 像素宽度 | 验证键盘全选并删除文字。示例仅挂载文字框与日历，没有模拟单独清除按钮、UTC 查询、弹层或页面布局 |

候选示例在内存中构建，加载参考项目的 Input 与 Calendar；测试核对当前项目的 Input 源码及官方 Calendar 文件内容，仅允许指定的导入路径差异。该示例用于检查组件实际具备的输入和选择行为，未连接业务接口，未测试手机系统键盘。原页面的无效日期行为维持上文记录。

在本工作区的 `web/frontend` 中执行（本机需安装 Chrome，参考项目需已安装依赖）：

```sh
curl -fsSL https://www.fluidfunctionalism.com/r/base/calendar.json -o /tmp/calendar-5211.json
FLUID_REFERENCE=/Users/jennifer/orca/workspaces/cyberstrikeai-fluid \
FLUID_CALENDAR_JSON=/tmp/calendar-5211.json \
npx playwright test -c tests/audit-dates/playwright.config.mjs --repeat-each=2
```

配置使用本地端口 5211；参考项目只读。未指定两个环境变量时只运行现有页面测试，跳过候选组合，不能据此判定组合通过。

[官方 Calendar 文档](https://www.fluidfunctionalism.com/docs/calendar) · [官方 Base UI Calendar 文件](https://www.fluidfunctionalism.com/r/base/calendar.json)

实际执行结果：原有三个用例、现有控件的四种语言用例、候选组合的四种语言用例，各运行两次，合计 `22 passed (29.8s)`。另将候选组合的时间列表数量按等效要求设为 3，中文用例在该项报告 `Expected: 3 / Received: 0`，退出码为 1。

## 日期与三列时间组合检查（集成基线 `11c2af27`）

保留开始时间和结束时间的 Semi 控件。两个组合均可从时、分、秒各选择一个值；本次发现的差异涉及日期导航、无效日期解析及项目依赖。

| 实测操作 | 原页面与组合的结果 |
| --- | --- |
| 手动填写时间，再修改日期和三列时间 | 两个组合均能保留手动输入的秒数，选择次日和 `03:12:34` 后显示 `2024-06-16 03:12:34`。上海时区下，点击筛选才发送模拟 GET，参数为 `2024-06-15T19:12:34.000Z`。清空文字并提交后查询省略日期参数。 |
| 切换时间面板 | 原面板和 ScrollArea 组合同时显示三列，可逐列点击。三个 Select 在未展开时显示三个触发器和零个列表，需要逐个展开；选项支持键盘确认。 |
| 从 2024 年 6 月选择上一年的同一天 | 原面板点击“Previous year”一次，再选 15 日，保留原时间 `03:12:34`。两个组合的日历均有上个月按钮，均无上一年按钮；直接替换会失去一次跨年的入口。 |
| 空字段填写 `2023-02-29 23:59:59`，按 Enter、Tab 后提交 | 固定时钟下，原页面的两个字段分别提交时钟时间 `2024-06-07T08:09:10.123Z`。采用浏览器 Date 解析的组合则提交 `2023-03-01T15:59:59.000Z`。此差异来自示例的解析方式；Fluid Input 本身没有日期提交规则。 |

**依赖范围。** 用项目自身的模块解析器检查，`@base-ui/react/select` 和 `@base-ui/react/scroll-area` 均可解析，`@daypicker/react` 返回 `MODULE_NOT_FOUND`。官方 Calendar 依赖 `@daypicker/react@~10.0.2`，仅在独立参考工作区安装。测试在内存中连接经摘要核对的参考 Calendar 与本项目的 Input、Select、ScrollArea；没有将参考工作区路径写入业务代码。要发布该组合还需要引入日历依赖，并实现年份导航、日期提交规则，再验证两端的弹层与清除按钮。本次未改动依赖、业务代码或读取接口。

**复现。** 在 `web/frontend` 中运行下面的命令。需要前文注明的本地参考工作区及 Calendar 注册文件。命令排除此前的 Input + 单独 Calendar 实验。

```sh
FLUID_REFERENCE=/Users/jennifer/orca/workspaces/cyberstrikeai-fluid \
FLUID_CALENDAR_JSON=/tmp/calendar-5211.json \
npx playwright test -c tests/audit-dates/playwright.config.mjs --grep-invert 'official Input \+ Calendar'
```

组合示例只挂载一个边界字段，验证四种语言、日历文字、页面方向、手动填写、时间列、清空和模拟查询；没有将它作为双字段生产页面验收。原页面两端独立清除、360 像素宽度、纽约夏令时、重置及其余参数仍由原页面用例验证。全程未操作导出。

另有一个原页面的小屏限制：360 像素宽度下，填写两个边界并按 Escape 后，日历仍可能遮住“筛选”。使用图书馆记录的首轮实测中，“下个月”按钮拦截了鼠标点击。纽约夏令时用例使用键盘激活“筛选”继续验证 UTC 值；本次未更改此行为。

实测结果：原页面 9 项、两个组合共 8 项，合计 17 项通过（Chrome，36.7 秒）。组合用例明确断言了已观察到的差异；通过表示复现了该差异。

## 已安装接口补充核对（集成基线 `98d5404e`）

**保留两个原输入框。** 当前工程中的 Fluid Input、Select、ScrollArea、Popover 足以呈现文字框、选项、滚动和弹层，但没有安装 Fluid Calendar、DatePicker 或其日历依赖。本工程对 `@daypicker/react` 和 `react-day-picker` 的模块解析结果均为 `MODULE_NOT_FOUND`。此前直接替换和跨项目日历组合的结论保持原样。

本次只在双字段夹具中验证另一条路径：用已安装的 Semi 2.105.0 `DatePicker.triggerRender` 渲染 Fluid Input，原 DatePicker 仍负责日期面板、时间面板、解析和格式化。只把输入事件传回原控件，并复用原 `onChange(date, text)` 返回的格式化文字。没有添加依赖或日期解析器。

| 缺口 | 本地 Chrome 实测 |
| --- | --- |
| 秒级输入及时间面板 | 两个字段都能手动输入秒。时间面板保留三列；将秒从 `34` 选为 `59` 后保留小时和分钟，仅激活“筛选”才读取。 |
| 一次跨年 | 两个字段都能点一次“Previous year”从 2024 年 6 月移到 2023 年 6 月；再选 15 日，时分秒保持。修改秒为 `59` 后，相应参数为 `2023-06-14T19:12:59.000Z`（上海时区）。 |
| 无效闰日 | 在任一空字段输入 `2023-02-29 23:59:59`，按 Enter、Tab 后显示 `2024-06-07 16:09:10`，筛选提交固定时钟的 `2024-06-07T08:09:10.123Z`；沿用原有回退。 |
| 窄屏键盘 | 360 像素下，原页面和夹具均按“Choose date → 开始时间 → Choose date → 结束时间 → 筛选”的顺序获得焦点；Shift+Tab 返回结束时间。两端秒数正确，激活“筛选”之前没有新增日志读取。这里验证的是桌面 Chrome 的窄视口和物理键盘操作。 |

**尚未替换的原因。** `triggerRender` 是公开扩展点，但现行类型以 `DatePickerProps` 描述回调参数，未单独声明夹具依赖的 `onEnterPress` 和 `inputRef`；上述行为来自当前安装版本实际传入的参数。此外，自定义触发器未自动继承原输入框的独立清除按钮，窄屏对照确认了这个差异。通过四项局部检查只说明可以复用当前 Semi 的面板和解析功能，生产页面、权限、请求和原有提交行为均未更改。

只运行新增夹具；此前的直接替换实验不在执行范围内：

```sh
cd web/frontend
npx --no-install playwright test -c tests/audit-dates/public-trigger.config.mjs --repeat-each=2
```

执行结果：6 项各两次，12 次通过。原审计页面和夹具只接收拦截后的虚构馆藏历史 GET，没有打开导出。

根目录 Playwright 和本目录专用配置使用各自的 `baseURL`。请求拦截只允许配置的本机来源；对照用例缺少参考目录或日历注册文件时，仍按原条件跳过。
