# 系统设置分区回归

在 `web/frontend` 执行：

```sh
npx playwright test settings-directory.spec.mjs settings-tab-navigation.spec.mjs shell-theme.spec.mjs --reporter=list
```

目录保留基本设置、模型与工具，以及具备 `config:read` 权限的账号可见的调用拦截。桌面目录位于内容侧边，手机目录位于内容上方。方向键移动焦点，回车或空格选择分区。切换保留其他查询参数、已访问分区的草稿和加载状态。

五个旧地址在设置内部用 `replace` 进入 `section=basic`。缺少 `config:read` 时基础配置仅显示权限提示；直接访问调用拦截显示 403。已撤下分区的控件测试从独立的测试页面加载组件；产品目录和旧链接测试访问实际应用路由。所有接口均使用浏览器模拟响应。
