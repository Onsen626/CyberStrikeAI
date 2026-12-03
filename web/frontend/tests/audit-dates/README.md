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
