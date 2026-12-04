import '../../src/pages/platform-rbac/record-lists.css';
import '../../src/pages/knowledge-retrieval-logs/controls.css';
import '../../src/pages/settings/page.css';
import '../../src/pages/mcp-monitor/page.css';
import '../../src/pages/asset-overview/page.css';
import '../../src/pages/chat/page.css';
import { createRoot } from 'react-dom/client';
import { Banner, Button, Checkbox, Input, Radio, Switch, Typography } from '@douyinfe/semi-ui';

export function mount(host) {
    createRoot(host).render(<section aria-label="选中状态示例" style={{padding: 20, background: 'var(--cs-card)'}}>
        <Banner type="info" bordered description="模拟记录" />
        <Checkbox defaultChecked>已选</Checkbox><Checkbox indeterminate>部分选中</Checkbox>
        <Switch defaultChecked aria-label="开关" />
        <Input aria-label="记录名称" /><Radio defaultChecked>馆藏记录</Radio>
        <Button type="primary" theme="solid">查看记录</Button>
        <Radio.Group type="button" defaultValue="current"><Radio value="current">当前</Radio><Radio value="all">全部</Radio></Radio.Group>
        <div data-testid="action-samples">
            <button className="rbac-record-edit">编辑</button>
            <button className="retrieval-history-query cs-fluid-control">检索记录</button>
            <button className="settings-tab-overflow">更多设置</button>
            <button className="mcp-monitor-tool-link">工具记录</button>
            <button className="chat-sidebar-action cs-fluid-control">历史操作</button>
            <button className="asset-overview-period-option" data-checked><span>本周</span></button>
        </div>
        <Typography.Text link={{href:'#example'}}>记录链接</Typography.Text>
    </section>);
}
