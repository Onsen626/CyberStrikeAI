# 审计页面静态包验证

从 `web/frontend` 执行：

```sh
export AUDIT_STATIC_ROOT="$(mktemp -d)/production"
mkdir -p "$AUDIT_STATIC_ROOT/static"
./node_modules/.bin/vite build --outDir "$AUDIT_STATIC_ROOT/static/app"
cp -R ../static/i18n ../static/logo.png ../static/favicon.ico ../static/site.webmanifest "$AUDIT_STATIC_ROOT/static/"
./node_modules/.bin/playwright test -c tests/audit-static-entry/playwright.config.mjs
```

此用例验证浅色和深色下的已发布静态页面。只有审计读取权限的账号访问原审计地址时进入基础配置，并看到 config:read 权限提示。读取旧审计接口或写入任何接口均会导致测试失败。
