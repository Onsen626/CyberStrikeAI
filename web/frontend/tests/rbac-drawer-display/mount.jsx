import '@douyinfe/semi-ui/react19-adapter';
import { useId, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Form, Select } from '@douyinfe/semi-ui';
import { DrawerFormSelect, DrawerSelect } from '../../src/components/fluid/forms/DrawerSelect';
import { Drawer } from '../../src/components/ui';
import { FluidDrawer } from '../../src/components/fluid/Drawer';
import { I18nProvider } from '../../src/lib/i18n';
import '../../src/styles/app.css';

const params = new URLSearchParams(location.search);
const Panel = params.get('panel') === 'legacy' ? Drawer : FluidDrawer;
const width = Number(params.get('width'));
const choices = ['纸张', '书签', '画册'].map(label => ({ label, value: label }));

function Example() {
    const [entry, setEntry] = useState('');
    const open = Boolean(entry);
    const [submits, setSubmits] = useState(0);
    const [busy, setBusy] = useState(false);
    const grant = width === 560;
    const formId = useId();
    const useDrawerHost = Panel === FluidDrawer && params.get('bodyMenu') !== '1';
    const KindSelect = useDrawerHost ? DrawerFormSelect : Form.Select;
    const MarkSelect = useDrawerHost ? DrawerSelect : Select;
    const panel = <Panel key={entry === 'another' ? 'another' : 'new'} visible={open} title="普通资料" onCancel={() => setEntry('')}
        width={width} confirmLoading={busy} closable={!busy} maskClosable={!busy} closeOnEsc={!busy}
        cancelButtonProps={{ disabled: busy }} {...(grant ? { formId } : { onOk: () => setSubmits(n => n + 1) })}>
        {open && <Form id={formId} initValues={{ title: '原始标题' }} onSubmit={() => setSubmits(n => n + 1)}>
            <Form.Input field="title" label="标题" />
            <KindSelect field="kind" label="类别" filter={grant} multiple={width === 620} optionList={choices} />
            {grant && <MarkSelect aria-label="标记" multiple optionList={choices} />}
            {grant && <button type="button" onClick={() => setBusy(!busy)}>模拟等待</button>}
        </Form>}
    </Panel>;
    return <>
        <button onClick={() => setEntry('new')}>打开资料</button>
        <button onClick={() => setEntry('another')}>查看另一份资料</button>
        <output aria-label="本地确认次数">{submits}</output>
        {(!grant || open) && panel}
    </>;
}

createRoot(document.querySelector('main')).render(<I18nProvider><Example /></I18nProvider>);
