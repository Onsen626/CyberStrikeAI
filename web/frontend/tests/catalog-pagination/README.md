# 真实知识目录分页验证

在 `web/frontend` 运行：

```sh
./node_modules/.bin/playwright test tests/fluid-pagination.spec.mjs --reporter=list
./node_modules/.bin/playwright test -c tests/catalog-pagination/static.config.mjs --reporter=list
```

第二条命令使用当前仓库的 `web/static/app`。它需要本地端口 5199 空闲，仅运行真实目录用例，使用浏览器模拟业务接口。开发模式另有三个组件用例，覆盖跳页输入、非默认条数和保留首条记录等参数。

## 本次观察（基线 e829651a）

- 原用例在已加载知识目录后请求 `/static/app/tests/fixtures/fluid-pagination.jsx`，静态服务器返回 HTTP 404，浏览器报告 `Failed to fetch dynamically imported module`。
- 修改后，开发模式四项通过。静态包真实页面一项通过；服务器对 `knowledge-management-BGz8jKk6.js` 和 `FluidDataTable-B5m0ZVx0.js` 返回 HTTP 200，页面没有请求开发夹具。
- 模拟书目总数 200,000，初始每页 20 条，共 10,000 页。回车打开省略菜单，Escape 关闭并将焦点送回入口。再次展开并按 End，第 9998 页处于选中状态，可见选项少于 20 个；此前未新增书目请求。
- 按回车后，目录读取 `limit=20&offset=199940`，显示第 199941 至 199960 条，键盘焦点落在当前页按钮。切换至每页 50 条后，只读取 `limit=50&offset=0`，回到第一页，显示第 1 至 50 条、总页数 4,000，总书目数保持不变，跳页输入框始终隐藏。
- 测试附有 `catalog-pagination-reads` 请求记录。没有业务写入，也没有启动后台、执行索引或检索。
