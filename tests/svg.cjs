// Run after packaging with Chrome and playwright-core. Pass a URL to check a deployment.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const fs = require('node:fs');
const {chromium}=require('playwright-core');
const url=process.argv[2]||pathToFileURL(path.resolve(__dirname,'../ship/offline/Workroom/svg-path/index.html')).href;

async function geometry(page) {
 const {inspectPath}=await import('../lib/svg-path.mjs');
 // Ask the browser to interpret both paths directly, using both SVG fill rules.
 // Offset the sample grid slightly so it does not fall on integer corners.
 const paths=[];
 for(let i=0;i<48;i++){
  const x=i%8, y=(i*7)%11;
  const mid=['h-5v4l6 3','q3-4 5 1t4 3','c3 7 2 0 5 6s4-2 5-1','a4 7 23 017 5','H17V10L9 8','C3 9 11 5 8 6S3 6 9 9'][i%6];
  const raw='M'+(x+3)+' '+(y+3)+mid+'m4 3 1-6 4 6'+(i%4===0?'z l3 4 4 1':'')+'m-1 6l5-7 1 7 M7 7h7v7H7Z';
  const p=inspectPath(raw);paths.push([raw,p.fixed,p.blind]);
 }
 const result=await page.evaluate(rows=>{
  const ctx=document.createElement('canvas').getContext('2d');
  let n=0,missed=0,shifted=0;
  for(const row of rows){
   const [a,b,c]=row.map(d=>new Path2D(d));
   for(const rule of ['nonzero','evenodd'])for(let x=-4.87;x<40;x++)for(let y=-4.71;y<40;y++){
    const inside=ctx.isPointInPath(a,x,y,rule);
    n++;if(inside!==ctx.isPointInPath(b,x,y,rule))missed++;
    if(inside!==ctx.isPointInPath(c,x,y,rule))shifted++;
   }
  }
  return {n,missed,shifted};
 },paths);
 console.log('Sampled fills',result);
 assert.equal(result.missed,0);
 assert(result.shifted>0);
}
async function run(){
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const errors=[],outgoing=[];
  const page=await browser.newPage({acceptDownloads:true,reducedMotion:'reduce'});
  if(process.env.AXE_PATH)await page.addInitScript({path:process.env.AXE_PATH});
  page.setDefaultTimeout(5500);
  const $=id=>page.locator('#'+id),view=v=>page.locator('[data-view="'+v+'"]');
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(new URL('../',url).href))outgoing.push(r.url())});
  const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Page width at '+page.viewportSize().width);
  for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:width<500?844:900});
   await page.goto(url);await page.waitForLoadState('load');
   await fit();
   assert.equal(await $('sail-state').innerText(),'40 units to the right');
   assert.match(await $('path-out').inputValue(),/Z M56 42 l0 -24 l24 24Z/);
   if(process.env.SHOT_DIR&&[390,1440].includes(width)){
    await page.screenshot({path:path.join(process.env.SHOT_DIR,'sail-'+width+'.png')});
   }
   await view('original').click();assert.match(await $('seams').getAttribute('d'),/^M10 42 L50 42 M80 42 L56 42$/);
   await view('fixed').click();assert.equal(await $('sail-state').innerText(),'Back at (56, 42)');
   assert.equal(await $('artwork').getAttribute('d'),await $('path-out').inputValue());
   await $('breakdown').locator('summary').click();
   assert.equal(await page.locator('.sail-table tr').count(),4);
   assert.match(await page.locator('.sail-table tr').nth(2).innerText(),/40 0/);await fit();
   await $('path-in').fill('M-1.1e2 0 L9 0L10 10m3 5 7-9 5 4');
   assert(await $('path-result').isHidden());
   assert.equal(await $('path-out').inputValue(),'');
   await $('path-go').click();assert.equal(await $('path-count').innerText(),'2 open outlines');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'path-count');
   assert.match(await $('path-out').inputValue(),/M13 15 l7 -9 l5 4Z/);
   await $('rule').selectOption('evenodd');
   await view('blind').click();
   assert.equal(await $('sail-state').innerText(),'1 start moved');
   assert.equal(await $('artwork').getAttribute('fill-rule'),'evenodd');
   assert.match(await $('original-shadow').getAttribute('d'),/^M/);
   await view('fixed').click();await fit();
   await $('path-in').fill('M0 0H1V1H0Z');await $('path-go').click();
   assert.equal(await $('path-count').innerText(),'All outlines closed');
   assert(await $('path-export').isHidden());
   for(const text of ['<svg><path d="M0 0H10"/></svg>','M0 0L2','M0 0A2 3 1 0 5 4 6']){
    await $('path-in').fill(text);await $('path-go').click();
    assert.equal(await $('path-in').getAttribute('aria-invalid'),'true');
    assert(await $('path-result').isHidden());assert.equal(await $('path-out').inputValue(),'');
    assert(await $('path-error').innerText());
    assert(await $('compare').evaluate(x=>x.inert));
   }
   await $('restore-boat').click();assert.equal(await $('path-in').getAttribute('aria-invalid'),null);
   assert.equal(await view('blind').getAttribute('aria-pressed'),'true');
  }
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
  await $('copy-path').click();
  assert.match(await $('copy-message').innerText(),/Path selected/);
  assert(await $('path-out').evaluate(e=>e.selectionStart===0&&e.selectionEnd===e.value.length));
  const [save]=await Promise.all([page.waitForEvent('download'),$('save-path').click()]);
  assert.equal(save.suggestedFilename(),'closed-path.txt');
  assert.equal(fs.readFileSync(await save.path(),'utf8'),(await $('path-out').inputValue())+'\n');
  await geometry(page);
  if(process.env.AXE_PATH){
   const fail=await page.evaluate(async()=> (await axe.run({runOnly:{type:'tag', values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
   assert.deepEqual(fail,[]);
  }
  assert.deepEqual(outgoing,[]);assert.deepEqual(errors,[]);
  console.log('Five widths, three drawings, path input, invalid data, export, clipboard fallback and outbound calls passed.');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
