const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
p.on('pageerror',e=>{console.log('ERROR',e);errors.push(e)});p.setDefaultTimeout(3500);
await p.goto(require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../docs/index.html')).href);await p.waitForTimeout(350);
const snap=async name=>assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),name);
await snap('ide');console.log(await p.locator('#result').innerText());
await p.click('#lang');
for(const [width,height] of [[320,568],[390,844],[820,780],[1024,768],[1280,760]]){
 await p.setViewportSize({width,height});await snap('ide '+width);
 assert.ok(await p.evaluate(()=>document.body.scrollHeight<=innerHeight),'vertical overflow at '+width);
 if(width<=920){
  await p.click('#asmTab');
  assert.ok(await p.locator('#listing .current').isVisible());
  await p.click('#varsTab');
  assert.ok(await p.locator('#slots code').isVisible());
  if(width<=740)await p.click('#sourceTab')
 }
 assert.ok(await p.locator('#editor').isVisible())
}
assert.equal(await p.locator('#bits i').count(),32);
assert.equal(await p.locator('#bits .on').count(),3);
await p.click('#radix');assert.equal(await p.locator('#slots code').innerText(),'0x00002410');
await p.click('#radix');
await p.click('#values .line:last-child');
assert.equal(await p.locator('#watch').inputValue(),'steps');
await p.click('#listing [data-pc="25"]');
assert.equal(await p.evaluate(()=>point+1),1573);
await p.click('#prev');
assert.match(await p.locator('#op').innerText(),/3077 → 9232/);
const val=()=>p.locator('#result b').innerText();
assert.equal(await val(),'111');
await p.click('#first');await p.click('#next');assert.ok(await p.locator('#listing .current').count());assert.ok(await p.locator('#calls .line').count());
await p.click('#play');await p.waitForTimeout(350);await p.click('#play');assert.ok(await p.evaluate(()=>point>1));
for (let [k,n] of Object.entries({fibonacci:610,gcd:21,factorial:362880,bits:10,blank:42})){
 await p.selectOption('#example',k);assert.equal(await val(),String(n));
}
await p.fill('#code','fn main() -> u32 { return 25 / 0; }');await p.click('#run');assert.match(await p.locator('#result').innerText(),/invalid/);
await p.fill('#code','fn main() -> u32 { 64 + 7 }');await p.click('#run');assert.equal(await val(),'71');
await p.setInputFiles('#file',{name:'hello.rt',mimeType:'text/plain',buffer:Buffer.from('fn main()->u32 { 75 }')});await p.waitForTimeout(150);assert.equal(await val(),'75');
const saved=p.waitForEvent('download');await p.click('#save');assert.equal((await saved).suggestedFilename(),'hello.rt');
const demoURL=p.url();
await p.goto(demoURL+'#collatz-store');
await p.reload();
assert.match(await p.locator('#op').innerText(),/store value/);
assert.equal(await p.locator('#watchVal').innerText(),'3077');
assert.equal(await p.locator('#slots code').innerText(),'9232');
await p.click('#next');
assert.equal(await p.locator('#watchVal').innerText(),'9232');
await p.goto(demoURL+'#factorial');
await p.reload();
assert.equal(await p.locator('#calls .line').count(),4);
assert.deepEqual(errors,[]);console.log('all passed')
}finally{await b.close()}
})()
