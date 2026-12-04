# 技能管理：普通文档目录的文字与删除确认

原确认框在等待模拟请求时仍可取消；模拟请求失败后，确认框保持打开，恢复确认按钮，不显示内联错误。此前直接使用 Fluid 默认模式会改变这两项行为。现在只有目录行的删除确认使用 `mode: 'document-catalog'`。默认模式仍在等待时禁用取消并阻止 Escape、显示失败原因。原权限检查、文案、业务回调未改动。

等待与错误状态由每个确认框实例保存。取消只关闭当前界面，已经发出的模拟请求仍会完成。旧回调完成时只会请求关闭原实例，重新打开的确认框及其等待状态保持不变。

- `skill-document-row-actions.spec.mjs`：使用虚构读书笔记，验证只读权限、打开与取消、焦点返回、Escape 与关闭按钮、等待期间取消、失败后重试，以及旧请求完成时新确认框仍在等待。只读取普通目录记录和文件名，未读取文件正文或执行技能。
- `fluid-confirmation-default.spec.mjs`：使用模拟知识目录书目验证普通 Fluid 模式，等待期间取消与确认均禁用；失败后显示错误，成功重试后关闭并返回焦点。没有执行索引或检索。
- 列表说明继续使用 `OverflowText`，发生截断时才显示完整文字。原用例继续覆盖浅色桌面与深色窄屏。

开发模式可在 `web/frontend` 执行：

```sh
./node_modules/.bin/playwright test tests/skill-document-row-actions.spec.mjs tests/fluid-confirmation-default.spec.mjs --reporter=list
```

本次对照使用基线 `a03b9ae6` 与独立端口 5213，静态验证构建输出至临时目录，未改仓库中的发布包。全部业务请求在浏览器内由测试夹具响应。

基线：目录八项、默认模式一项通过。迁移后：开发模式九项、临时静态包九项通过。独立端口日志分别为 `/tmp/document-confirm-baseline-full.log`、`/tmp/document-confirm-late-baseline.log`、`/tmp/confirmation-default-baseline.log`、`/tmp/document-confirm-final.log`、`/tmp/confirmation-default-final.log`、`/tmp/document-confirm-static.log` 和 `/tmp/confirmation-default-static.log`。
