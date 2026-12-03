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
