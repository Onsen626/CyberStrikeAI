import {expect, test, visit, STREAM_REPLY, UI_PERMISSIONS} from './fixtures.mjs';
import {join} from 'node:path';
for(const width of [390,1440]) for(const theme of ['light','dark']){
    test.describe(width+' '+theme,()=>{
        test.use({viewport:{width,height:850},colorScheme:theme,reducedMotion:'reduce'});
        test('suggestion fills and focuses the composer within the viewport',async({page,mockApi},info)=>{
            mockApi.respond('GET','/api/conversations',{json:{conversations:[],total:0,projectGroups:[]}});
            const main=await visit(page,'chat');
            const input=main.locator('textarea');
            const suggestion=main.getByRole('option',{name:/整理这份材料/});
            await expect(suggestion).toBeVisible();
            await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
            const shell=await main.locator('.chat-composer-box').boundingBox();
            const submit=await main.locator('.chat-composer-send').boundingBox();
            expect(submit.x+submit.width).toBeLessThanOrEqual(shell.x+shell.width+1);
            expect(shell.y).toBeGreaterThan((await main.locator('.chat-messages').boundingBox()).y);
            await page.screenshot({path:process.env.CHAT_SHOTS?join(process.env.CHAT_SHOTS,width+'-'+theme+'.png'):info.outputPath('chat.png')});
            await suggestion.click();
            await expect(input).toHaveValue('整理这份材料的要点');await expect(input).toBeFocused();
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
test('drop attaches a document; Enter consumes only the mock stream',async({page,mockApi})=>{
    const prompt='整理文档。';
    mockApi.enableChatStream(prompt);
    mockApi.respond('GET','/api/conversations',{json:{conversations:[],total:0}});
    mockApi.respond('POST','/api/chat-uploads',{json:{absolutePath:'/fixture/document.txt'}});
    const main=await visit(page,'chat');
    await main.locator('.chat-composer-box').evaluate(el=>{
        const data=new DataTransfer();data.items.add(new File(['sample'],'document.txt',{type:'text/plain'}));
        el.dispatchEvent(new DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true}));
    });
    await expect(main.locator('.chat-file-chip')).toContainText('已上传');
    await main.locator('textarea').fill(prompt);
    await main.locator('textarea').press('Enter');
    await expect(main.locator('.chat-msg-assistant').getByText(STREAM_REPLY,{exact:true})).toBeVisible();
    expect(mockApi.calls('POST','/api/chat-uploads')).toHaveLength(1);
});

test('busy conversation keeps a queued draft editable without sending', async ({ page, mockApi }) => {
    // The shared default history has one conversation with an active simulated task.
    const main = await visit(page, 'chat');
    const input = main.locator('textarea');
    await expect(main.getByRole('button', { name:'停止', exact:true })).toBeVisible();
    await input.fill('整理目录');
    await main.getByRole('button', {name:'排队', exact:true}).click();
    const card = main.getByRole('group', {name:'整理目录',exact:true});
    await expect(card).toBeVisible();
    await expect(input).toHaveValue('');
    await expect(main.getByRole('button', {name:'停止',exact:true})).toBeVisible();
    await card.press('Enter');
    await expect(input).toHaveValue('整理目录');
    await expect(input).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});

for (const width of [390, 1440]) {
    test('transcript margins and composer margins match at '+width, async ({page,mockApi},info) => {
        await page.setViewportSize({width,height:850});
        mockApi.respond('GET','/api/agent-loop/tasks',{json:{tasks:[]}});
        const main = await visit(page,'chat');
        const row = main.locator('.chat-msg-assistant').first();
        await expect(row).toBeVisible();
        const box = main.locator('.chat-composer-box');
        const [message, composer, header] = await Promise.all([row,box,main.locator('.chat-header')].map(el=>el.boundingBox()));
        expect(message.x).toBeCloseTo(composer.x,0);
        expect(message.x+message.width).toBeCloseTo(composer.x+composer.width,0);
        expect(message.y).toBeGreaterThanOrEqual(header.y+header.height);
        expect(message.y+message.height).toBeLessThan(composer.y);
        await page.screenshot({path:process.env.CHAT_SHOTS?join(process.env.CHAT_SHOTS,width+'-history.png'):info.outputPath('history.png')});
    });
}

test.describe('users with stop permission', () => {
    test.use({ appPermissions: [...UI_PERMISSIONS, 'tasks:write'] });
    for (const kind of ['text', 'attachment']) {
        test('draft controls: stop preserves the ' + kind + ' draft during a reply', async ({ page, mockApi }) => {
            mockApi.respond('POST', '/api/agent-loop/cancel', { json: {} });
            mockApi.respond('POST', '/api/chat-uploads', { json: { absolutePath: '/fixture/note.txt' } });
            const main = await visit(page, 'chat');
            const stop = main.getByRole('button', { name: '停止', exact: true });
            await expect(stop).toBeEnabled();
            const input = main.locator('textarea');
            if (kind === 'text') await input.fill('待整理的笔记');
            else {
                await main.locator('.chat-composer-box input[type=file]').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('note') });
                await expect(main.locator('.chat-file-chip')).toContainText('已上传');
            }
            await expect(main.getByRole('button', { name: '排队', exact: true })).toBeEnabled();
            await expect(stop).toBeEnabled({ timeout: 2000 });
            await stop.click();
            await expect.poll(() => mockApi.calls('POST','/api/agent-loop/cancel').length).toBe(1);
            if (kind === 'text') await expect(input).toHaveValue('待整理的笔记');
            else await expect(main.locator('.chat-file-chip')).toContainText('note.txt');
            expect(mockApi.writes().map(request => request.path)).toEqual(
                kind === 'text' ? ['/api/agent-loop/cancel'] : ['/api/chat-uploads', '/api/agent-loop/cancel']
            );
        });
    }
});

test('draft controls: collapsed fourth card stays out of keyboard navigation', async ({ page, mockApi }) => {
    const main = await visit(page, 'chat');
    for (const text of ['甲','乙','丙','丁']) {
        await main.locator('textarea').fill(text);
        await main.getByRole('button', { name: '排队', exact: true }).click();
    }
    await page.mouse.move(0,0);
    const third = main.getByRole('group', { name: '丙', exact: true });
    await third.focus();
    await page.keyboard.press('Tab');
    const fourth = main.locator('[role=group][aria-label="丁"]');
    expect(await fourth.evaluate(el => el.contains(document.activeElement))).toBe(false);
    await main.getByRole('group', { name: '甲', exact: true }).hover();
    await expect(fourth).toHaveCSS('opacity', '1');
    await fourth.focus();
    await expect(fourth).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});

test('draft controls: queue actions have Chinese accessible names', async ({page, mockApi}) => {
    const main = await visit(page, 'chat');
    await main.locator('textarea').fill('目录');
    await main.getByRole('button', {name:'排队',exact:true}).click();
    const card = main.getByRole('group', {name:'目录',exact:true});
    await card.hover();
    await expect(card.getByRole('button',{name:'编辑排队草稿：目录'})).toBeVisible({timeout:2000});
    await expect(card.getByRole('button',{name:'移除排队草稿：目录'})).toBeVisible();
    expect(mockApi.writes()).toEqual([]);
});

test('draft controls: suggestions list has a Chinese accessible name', async ({page, mockApi}) => {
    mockApi.respond('GET','/api/conversations',{json:{conversations:[],total:0}});
    const main = await visit(page,'chat');
    await expect(main.getByRole('listbox',{name:'建议提示词'})).toBeVisible({timeout:2000});
    expect(mockApi.writes()).toEqual([]);
});

test('Enter while composing Chinese text keeps the draft; confirmed Enter queues it', async ({page, mockApi}) => {
    const main = await visit(page, 'chat');
    const input = main.locator('textarea');
    await input.fill('  整理目录  ');
    await input.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true });
    await expect(input).toHaveValue('  整理目录  ');
    await expect(main.getByRole('group', {name:'整理目录',exact:true})).toHaveCount(0);
    await input.press('Enter');
    await expect(main.getByRole('group', {name:'整理目录',exact:true})).toBeVisible();
    await expect(input).toHaveValue('');
    expect(mockApi.writes()).toEqual([]);
});
