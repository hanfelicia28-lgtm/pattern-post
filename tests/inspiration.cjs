const assert = require('node:assert/strict');
const { readFile, mkdir } = require('node:fs/promises');
const { resolve, extname } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const local = 'http://localhost:4189/pattern-post/';
const origin = process.argv[2] || local;
const root = resolve(__dirname, '../docs');
async function main() {
 const browser = await chromium.launch({ headless:true, executablePath:process.env.BROWSER_PATH || undefined });
 try {
  async function open(width=1440) {
   const page = await browser.newPage({ viewport:{width,height:1000},reducedMotion:'reduce' });
   const errors=[]; page.on('pageerror',e=>errors.push(e.message)); page.on('requestfailed',r=>console.log('REQUEST FAILED',r.url(),r.failure()?.errorText));
   if(origin===local) await page.route(local+'**',async route=>{
    const file=resolve(root,new URL(route.request().url()).pathname.slice('/pattern-post/'.length)||'index.html');
    const mime={'.html':'text/html; charset=utf-8','.woff2':'font/woff2','.jpg':'image/jpeg','.js':'text/javascript','.gz':'application/gzip'};
    try { await route.fulfill({body:await readFile(file),contentType:mime[extname(file)]}); } catch { await route.fulfill({status:404}); }
   });
   await page.goto(origin,{waitUntil:'domcontentloaded'});
   await page.locator('#open-inspiration').waitFor(); return {page,errors};
  }
  const {page,errors}=await open();
  const fixture=await page.evaluate(()=>{
   const c=document.createElement('canvas'); c.width=600;c.height=400;const x=c.getContext('2d');
   x.fillStyle='#dee7bf';x.fillRect(0,0,600,400);x.fillStyle='#74557c';
   for(let i=0;i<600;i+=50)for(let j=0;j<400;j+=50){x.beginPath();x.arc(i+20,j+20,9,0,Math.PI*2);x.fill();}
   return c.toDataURL('image/png');
  });
  const upload=async(data,name)=>page.locator('#inspiration-file').setInputFiles({name,mimeType:'image/png',buffer:Buffer.from(data.split(',')[1],'base64')});
  await page.locator('#open-inspiration').click(); await upload(fixture,'pattern.png');
  await page.locator('#inspiration-editor').waitFor();
  await page.locator('#crop-w').fill('50');await page.locator('#crop-h').fill('50');
  await page.locator('#extract-pattern').click();
  assert.ok(await page.locator('#inspiration-palette button').count()>=2);
  await page.locator('#inspiration-background').check();
  await mkdir(resolve(require('node:os').tmpdir(),'pattern-post-inspiration-preview'),{recursive:true});
  await page.screenshot({path:resolve(require('node:os').tmpdir(),'pattern-post-inspiration-preview/desktop.png')});
  await page.locator('#inspiration-apply').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('pattern-post.draft.v1')||'{}').paper?.pattern==='inspiration');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('pattern-post.draft.v1')));
  assert.ok(saved.paper.image.startsWith('data:image/jpeg;base64,')); assert.ok(saved.paper.image.length<=4500);
  assert.equal(saved.envelope.image,saved.paper.image);assert.equal(saved.skin.image,saved.paper.image);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#studio-paper .paper')?.style.getPropertyValue('--pattern').includes('data:image/jpeg'));
  await page.locator('#save-design').click();await page.locator('#design-name').fill('灵感花纹');await page.locator('#collection-form button').click();
  await page.locator('#collection-dialog form[method="dialog"] button').click();
  // Different input letterforms must change the ranking, not return a fixed list.
  for(const [id,family] of [['playful','Post Playful'],['sans','Post Sans'],['soft','Post Soft Serif']]) {
   const textImage=await page.evaluate(async family=>{
    await document.fonts.load('64px "'+family+'"');const c=document.createElement('canvas');c.width=700;c.height=130;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,700,130);ctx.fillStyle='#000';ctx.font='64px "'+family+'"';ctx.fillText('寄一封信',30,90);return c.toDataURL('image/png');
   },family);
   await page.locator('#open-inspiration').click();await upload(textImage,id+'.png');
   await page.locator('#inspiration-text').fill('寄一封信');await page.locator('#match-font').click();
   await page.waitForFunction(()=>!document.querySelector('#inspiration-work').disabled);
   await page.locator('.font-match').first().waitFor();
   assert.equal(await page.locator('.font-match').first().getAttribute('data-font'),id);
   await page.locator('.font-match').first().click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pattern-post.draft.v1')).paper.font),id);
   if(id==='sans') {
    await page.locator('#recognize-font').click();
    await page.waitForFunction(()=>!document.querySelector('#inspiration-work').disabled,{},{timeout:110000});
    const transcript=await page.locator('#inspiration-text').inputValue();
    console.log('OCR:',transcript,await page.locator('#inspiration-status').textContent());
    assert.match(await page.locator('#inspiration-status').textContent(),/已按字形/);
    assert.match(transcript.replace(/\s/g,''),/寄一封信/);
    assert.equal(await page.locator('.font-match').first().getAttribute('data-font'),id);
    await page.screenshot({path:resolve(require('node:os').tmpdir(),'pattern-post-inspiration-preview/fonts.png')});
   }
   await page.locator('#inspiration-dialog form[method="dialog"] button').click();
  }
  await page.getByRole('button',{name:'写信',exact:true}).click();await page.locator('#body').fill('字'.repeat(1800));
  await page.locator('#share').click();await page.locator('#share-dialog').waitFor();const link=await page.locator('#share-url').inputValue();
  const mobile=await open(360);await mobile.page.goto(link,{waitUntil:'domcontentloaded'});await mobile.page.locator('#open-letter').click();
  await mobile.page.locator('#opened').waitFor();
  assert.equal(await mobile.page.locator('#reader-paper .letter-body').textContent(),'字'.repeat(1800));
  assert.ok(await mobile.page.locator('#reader-paper .paper').evaluate(el=>el.style.getPropertyValue('--pattern').includes('data:image/jpeg')));
  assert.ok(await mobile.page.locator('#reader').evaluate(el=>el.style.getPropertyValue('--skin-image').includes('data:image/jpeg')));
  await mobile.page.locator('#reply-in-style').click();await mobile.page.locator('#body').waitFor();assert.equal(await mobile.page.locator('#body').inputValue(),'');
  await mobile.page.locator('#open-inspiration').click();await mobile.page.locator('#inspiration-file').setInputFiles({name:'pattern.png',mimeType:'image/png',buffer:Buffer.from(fixture.split(',')[1],'base64')});
  await mobile.page.locator('#inspiration-editor').waitFor();
  assert.equal(await mobile.page.locator('#inspiration-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  await mobile.page.screenshot({path:resolve(require('node:os').tmpdir(),'pattern-post-inspiration-preview/mobile.png')});
  const fault=await open(); const fp=fault.page;
  await fp.locator('#open-inspiration').click();
  const textFixture=await fp.evaluate(async()=>{await document.fonts.load('64px "Post Sans"');const c=document.createElement('canvas');c.width=400;c.height=120;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,400,120);x.fillStyle='black';x.font='64px "Post Sans"';x.fillText('寄一封信',20,90);return c.toDataURL();});
  await fp.locator('#inspiration-file').setInputFiles({name:'text.png',mimeType:'image/png',buffer:Buffer.from(textFixture.split(',')[1],'base64')});
  await fp.locator('#inspiration-editor').waitFor();
  await fp.route('**/ocr/tesseract.min.js',route=>route.abort());
  await fp.locator('#recognize-font').click();
  await fp.waitForFunction(()=>!document.querySelector('#inspiration-work').disabled);
  assert.match(await fp.locator('#inspiration-status').textContent(),/没能下载/);
  await fp.locator('#inspiration-text').fill('寄一封信');await fp.locator('#match-font').click();await fp.locator('.font-match').first().waitFor();
  assert.equal(await fp.locator('.font-match').first().getAttribute('data-font'),'sans');
  await fp.unroute('**/ocr/tesseract.min.js');
  await fp.route('**/ocr/tesseract.min.js',async route=>{await new Promise(r=>setTimeout(r,800));await route.fulfill({body:await readFile(resolve(root,'assets/ocr/tesseract.min.js')),contentType:'text/javascript'});});
  await fp.locator('#recognize-font').click();await fp.locator('#inspiration-cancel').click();
  assert.match(await fp.locator('#inspiration-status').textContent(),/已取消/);
  await fp.waitForTimeout(1200);assert.equal(await fp.locator('#inspiration-work').isDisabled(),false);assert.match(await fp.locator('#inspiration-status').textContent(),/已取消/);
  assert.deepEqual(fault.errors,[]);
  assert.deepEqual(errors,[]);assert.deepEqual(mobile.errors,[]);
  console.log('Passed image crop, extracted colors, draft persistence, font rankings, real Chinese OCR, image sharing at full letter length, mobile reply and layout.');
 } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
