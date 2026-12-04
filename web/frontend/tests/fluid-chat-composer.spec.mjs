import {expect, test, visit, STREAM_REPLY} from './fixtures.mjs';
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
