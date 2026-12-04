import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { FluidPagination } from '../../src/components/fluid/FluidPagination';
import { CompactPagination } from '../../src/components/fluid/CompactPagination';
import { I18nProvider } from '../../src/lib/i18n';

function Directory() {
    const [page, setPage] = useState(1);
    const [size, setSize] = useState(10);
    return <section aria-label="目录分页测试">
        <output>目录条目 {(page - 1) * size + 1}</output>
        <FluidPagination currentPage={page} pageSize={size} total={100000}
            showTotal showQuickJumper showSizeChanger pageSizeOpts={[10, 20]}
            onPageSizeChange={setSize} onPageChange={setPage} />
    </section>;
}

function Knowledge() {
    const [page, setPage] = useState(4);
    const [size, setSize] = useState(10);
    return <section aria-label="知识分页测试">
        <output>知识条目 {(page - 1) * size + 1}</output>
        <FluidPagination currentPage={page} pageSize={size} total={95}
            showTotal showSizeChanger pageSizeOpts={[20, 50]} preserveFirstRecord={false}
            onPageSizeChange={next => { setSize(next); setPage(1); }} onPageChange={setPage} />
    </section>;
}

export function mount(host) {
    createRoot(host).render(<I18nProvider>
        <Directory />
        <Knowledge />
        <CompactPagination label="紧凑分页测试" currentPage={2} pageCount={4} />
    </I18nProvider>);
}
