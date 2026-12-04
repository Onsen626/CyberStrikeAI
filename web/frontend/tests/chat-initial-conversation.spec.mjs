import { conversationListFixture, expect, test, visit } from './fixtures.mjs';

const older = {id:'early', title:'初稿', updated_at:'2026-10-01'};
const latest = {id:'recent', title:'定稿', updated_at:'2026-11-01'};
const fresh = {id:'fresh', title:'新对话'};
for (const scenario of ['recent', 'empty', 'explicit']) {
    test('initial chat selection: ' + scenario, async ({page, mockApi}) => {
        const rows = scenario === 'empty' ? [] : [older, latest];
        mockApi.respond('GET','/api/conversations', (_, url) => ({
            json:conversationListFixture([...rows].sort((a,b)=>b.updated_at.localeCompare(a.updated_at)), url)
        }));
        for (const row of [older, latest, fresh]) {
            mockApi.respond('GET','/api/conversations/'+row.id,{json:{...row,messages:row===fresh?[]:[{id:'msg',role:'user',content:row.title+'内容'}]}});
            mockApi.respond('GET','/api/conversations/'+row.id+'/plan-tasks',{json:{tasks:[]}});
        }
        mockApi.respond('POST','/api/conversations',{json:fresh});
        const main = await visit(page,scenario==='explicit'?'chat?conversation=early':'chat');
        if (scenario==='empty') {
            await expect(main.locator('.chat-welcome')).toBeVisible();
            await expect(main.locator('textarea')).toBeVisible();
            await expect(page).toHaveURL(/#\/chat$/);
        } else {
            const entry = scenario==='explicit'?older:latest;
            await expect(page).toHaveURL(new RegExp('conversation='+entry.id+'$'));
            await expect(main.getByText(entry.title+'内容')).toBeVisible();
            await main.getByRole('button',{name:'新建对话',exact:true}).click();
            await expect(page).toHaveURL(/conversation=fresh$/);
            await expect(main.locator('.chat-welcome')).toBeVisible();
        }
    });
}
