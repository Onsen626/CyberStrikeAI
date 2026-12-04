// Run with NODE_PATH pointing at a directory containing jsdom.
const {JSDOM} = require('jsdom');
const {test,after} = require('node:test');
const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const path = require('node:path');
const vm = require('node:vm');
const dom = new JSDOM('<div id="app"></div>', {url:'http://localhost', pretendToBeVisual:true});
for (const key of ['window','document','HTMLElement','Element','SVGElement','MutationObserver','getComputedStyle','requestAnimationFrame','cancelAnimationFrame']) global[key]=dom.window[key];
window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
global.ResizeObserver=class {observe(){} disconnect(){} unobserve(){}};
global.IS_REACT_ACT_ENVIRONMENT=true;
const React=require('react');
const {act,createElement:h}=React;
const {createRoot}=require('react-dom/client');
const output=buildSync({entryPoints:[path.resolve(__dirname,'../../components/fluid/vendor/input-message.tsx')],bundle:true,write:false,format:'cjs',platform:'node',jsx:'automatic',external:['react','react/*','react-dom','react-dom/*']}).outputFiles[0].text;
const mod={exports:{}};
vm.runInThisContext('(function(require,module,exports){'+output+'\n})')(require,mod,mod.exports);
const Input=mod.exports.InputMessage;
const root=createRoot(document.querySelector('#app'));
async function setup(value,props={}) {
    const sent=[];
    await act(()=>root.render(h(Input,{value,onValueChange(){},onSend:text=>sent.push(text),...props})));
    const field=document.querySelector('textarea');
    const enter=async (options={})=>{const e=new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,...options});await act(()=>field.dispatchEvent(e));return e;};
    return {sent,enter};
}
test('Enter submits the trimmed draft', async()=>{const {enter,sent}=await setup(' hello ');await enter();assert.deepEqual(sent,['hello']);});
test('Shift+Enter leaves the native newline available',async()=>{const {enter,sent}=await setup('two');assert.equal((await enter({shiftKey:true})).defaultPrevented,false);assert.deepEqual(sent,[]);});
test('blank and composing Enter do not submit',async()=>{const a=await setup('  ');await a.enter();assert.deepEqual(a.sent,[]);const b=await setup('中文');await b.enter({isComposing:true});assert.deepEqual(b.sent,[]);});
test('busy draft switches stop to queue without sending',async()=>{let queue=[];const props={status:'streaming',onStop(){},queue,onQueueChange:v=>{queue=v}};
await setup('',props);assert.ok(document.querySelector('button[aria-label="Stop"]'));const {enter,sent}=await setup('next',props);assert.ok(document.querySelector('button[aria-label="Queue message"]'));await enter();assert.equal(queue[0].text,'next');assert.deepEqual(sent,[]);});
after(async()=>{await act(()=>root.unmount());dom.window.close();});
