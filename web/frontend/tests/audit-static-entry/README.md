# 审计页面静态包验证

验证基线：集成提交 `ada4f483`。从 `web/frontend` 执行：

```sh
export AUDIT_STATIC_ROOT="$(mktemp -d)/production"
mkdir -p "$AUDIT_STATIC_ROOT/static"
./node_modules/.bin/vite build --outDir "$AUDIT_STATIC_ROOT/static/app"
cp -R ../static/i18n ../static/logo.png ../static/favicon.ico ../static/site.webmanifest "$AUDIT_STATIC_ROOT/static/"
./node_modules/.bin/playwright test -c tests/audit-static-entry/playwright.config.mjs
```

本次 Chrome 运行结果：`2 passed (3.3s)`。两个用例通过正式入口
`/static/app/#/settings?section=audit` 打开本地静态包，分别使用浅色和深色系统主题。
已检查列表的级别、类别、未知结果、保留天数标签和详情抽屉；Escape 保持详情打开，使用键盘选择关闭按钮后返回列表。
端口为 5212。浏览器只请求同源静态资源，接口均由模拟 GET 响应；两项测试均未观察到额外请求、写入、导出或页面异常。

用例也可从根目录 Playwright 配置运行。根目录开发服务器的结果只证明页面与模拟读取行为；上面的独立命令才检查发布包。开发时拦截 Vite 热更新连接，其余 WebSocket 仍由测试拒绝。开发服务器的 React StrictMode 会发出两次模拟详情读取；静态包仍要求恰好一次。
