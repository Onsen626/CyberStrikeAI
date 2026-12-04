# 环境选择器：清空后重新打开的键盘行为

使用虚构图书馆记录，先用鼠标选择「测试」，再用鼠标清空。重新打开后，已选选项始终为空；单独读取键盘高亮。以下两种宽度的结果一致：1440 和 390 像素。

| 实现 | 重新打开方式 | 刚打开时的高亮 | 第一次 ArrowDown 后 |
| --- | --- | --- | --- |
| Semi（保留） | 鼠标 | 测试 | 开发 |
| Semi（保留） | Enter | 测试 | 开发 |
| Fluid（`adfc2a19`） | 鼠标 | 无 | 生产 |
| Fluid（`adfc2a19`） | Enter | 生产 | 预发布 |

固定用例只按一次 ArrowDown，再按 Enter 确认「开发」，然后取消编辑并检查焦点。测试通过公开的 ARIA 关系、当前焦点及 Base UI 文档所述的 `data-highlighted` 状态区分高亮和已选值。

核对了项目安装的 Base UI 1.9.0 类型声明：`Select.Root` 可控制是否展开和已选值，`highlightItemOnHover` 仅控制指针移动，`actionsRef` 只提供 `close` 与 `unmount`；`Select.Popup.finalFocus` 处理关闭焦点，`Select.Positioner.alignItemWithTrigger` 不提供空值时的初始高亮选项。现有 Fluid Select 也没有设置空值后的初始高亮接口。因此只保留环境的原 Semi Select；状态和重要性继续使用 Fluid。

复现：在 `web/frontend` 运行：

```sh
./node_modules/.bin/playwright test tests/asset-editor-environment-keyboard.spec.mjs
```

将同一测试文件放入 `adfc2a19` 的独立工作副本，可重现表中 Fluid 的四个失败。用例通过浏览器模拟 GET 列表和项目数据，并拒绝其他接口；不会保存记录。本次本地验证使用隔离端口 5212。
