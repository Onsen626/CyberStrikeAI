# 页面分隔线对照

`SectionSeparator` 复用 Fluid `FieldSeparator`。项目设置的分隔线可被读屏识别；资产详情和接口文档的分隔线只作装饰，不会成为键盘焦点。

| 位置 | 保留的表现 |
| --- | --- |
| 项目设置 | 保留原有分区、线条颜色、1 像素线宽和上下 12 像素空隙。 |
| 资产详情抽屉 | 三条线的位置和全宽不变。底部按钮的顺序、关闭及关闭后焦点返回保留。 |
| 接口文档 | 分隔线高度 1 像素，上下边距各 1 像素。Tab 仍在文档展开按钮与查询参数字段之间移动。 |

从 `web/frontend` 运行 `./node_modules/.bin/playwright test api-docs-section-divider.spec asset-detail-footer.spec project-settings-status.spec --reporter=list`。浏览器只读取模拟馆藏和文档数据，未发送调试请求或写入记录。
