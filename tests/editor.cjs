const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH});try{
for(const width of [1400,390]){const page=await browser.newPage({viewport:{width,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());const base=process.argv[2]||'http://localhost:4189/';
if(!process.argv[2])await page.route(base+'**',async r=>{const file=path.resolve(__dirname,'../docs',new URL(r.request().url()).pathname.slice(1)||'editor.html');try{await r.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':'font/woff2'});}catch{await r.fulfill({status:404});}});
await page.goto(base+'editor.html',{waitUntil:'domcontentloaded'});await page.locator('#demo').click();
const bounds=await page.locator('#canvas').boundingBox();await page.mouse.move(bounds.x+bounds.width*.15,bounds.y+bounds.height*.26);await page.mouse.down();await page.mouse.move(bounds.x+bounds.width*.85,bounds.y+bounds.height*.48,{steps:8});await page.mouse.up();
await page.locator('#on-image').fill('Dear Felicia');await page.locator('#font').selectOption('Georgia');await page.locator('#size').fill('75');await page.locator('#italic').check();
assert.equal(await page.locator('#text').inputValue(),'Dear Felicia');await page.locator('#text').fill('A letter\nfor you');assert.equal(await page.locator('#on-image').inputValue(),'A letter\nfor you');
await page.locator('#compare').click();assert.equal(await page.locator('#on-image').isHidden(),true);await page.locator('#compare').click();
const downloadPromise=page.waitForEvent('download');await page.locator('#export').click();const download=await downloadPromise;const output=path.join(require('node:os').tmpdir(),'post-editor-'+width+'.png');await download.saveAs(output);assert.ok((await fs.stat(output)).size>1000);
await page.locator('#add').click();assert.equal(await page.locator('#layers button').count(),2);await page.locator('#remove').click();assert.equal(await page.locator('#layers button').count(),1);await page.locator('#undo').click();assert.equal(await page.locator('#layers button').count(),2);
await page.locator('#sample').click();await page.locator('#canvas').click({position:{x:bounds.width*.5,y:bounds.height*.12}});assert.equal(await page.locator('#patch').inputValue(),'clone');
await page.locator('#font-file').setInputFiles(path.resolve(__dirname,'../docs/assets/fonts/playful.woff2'));await page.waitForFunction(()=>document.querySelector('#font').value.startsWith('Imported'));await page.locator('[data-mode="edit"]').click();await page.locator('#on-image').fill('你好');
await page.screenshot({path:path.join(require('node:os').tmpdir(),'post-editor-ui-'+width+'.png'),fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
await page.locator('#file').setInputFiles(output);await page.waitForFunction(()=>document.querySelectorAll('#layers button').length===0);assert.equal(await page.locator('#settings').evaluate(el=>el.disabled),true);console.log(width+'px passed crop, direct editing, font import, clone, undo, PNG export and re-upload');await page.close();
}
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
