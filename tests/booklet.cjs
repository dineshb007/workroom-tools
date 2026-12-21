// Run after python3 package.py. Use PROOFS for optional local review outputs.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(__dirname,'../ship/offline/Workroom/library/booklet-page-pairs/index.html')).href;
const out=process.env.PROOFS;
if(out)fs.mkdirSync(out,{recursive:true});
function verify(pdf,total,flat,letter){
 assert.equal(pdf.slice(0,8),'%PDF-1.7');
 const ref=Number(pdf.match(/startxref\n(\d+)\n%%EOF/)[1]);
 const [title,range,zero,...rows]=pdf.slice(ref).split('\n');
 assert.equal(title,'xref');assert.equal(range,'0 '+(total+4));assert.equal(zero,'0000000000 65535 f ');
 for(let i=1;i<total+4;i++)assert(pdf.slice(Number(rows[i-1].slice(0,10))).startsWith(i+' 0 obj\n'));
 const boxes=[...pdf.matchAll(/MediaBox \[0 0 ([.\d]+ [.\d]+)\]/g)];
 assert.equal(boxes.length,total/2);
 for(const m of boxes)assert.equal(m[1],letter?'792 612':'841.89 595.28');
 const streams=Array.from(pdf.matchAll(/\/Length (\d+) >>\nstream\n([\s\S]*?)endstream/g));
 assert.equal(streams.length,boxes.length);
 streams.forEach(([,size,data],i)=>{
  assert.equal(data.length,Number(size));
  assert(data.includes('Sheet '+(1+Math.floor(i/2))+' of '+(total/4)+'   /   '+(i%2?'BACK':'FRONT')));
  assert.equal(data.match(/\(TOP\)/g).length,2);
 });
 assert.deepEqual([...pdf.matchAll(/\((\d+|BLANK)\) Tj/g)].map(m=>m[1].toLowerCase()),flat);
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const errors=[];
  const p=await browser.newPage({acceptDownloads:true,offline:true});
  p.setDefaultTimeout(4800);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  if(process.env.AXE_PATH)await p.addInitScript({path:process.env.AXE_PATH});
  await p.goto(url);
  let count=0;
  for(const [width,n] of [[320,14],[390,8],[390,2],[768,3],[920,200],[1280,199],[1440,16]]){
   await p.setViewportSize({width,height:900});
   for(const right of [false,true])for(const before of [true,false]){
    const total=4*Math.ceil(n/4),pages=Array.from({length:n},(_,i)=>String(i+1));
    pages.splice(before?n-1:n,0,...Array(total-n).fill('blank'));
    await p.fill('[name="pages"]',String(n));
    await p.selectOption('[name="binding"]',right?'Right':'Left');
    await p.selectOption('[name="padding"]',before?'Before back cover':'After last page');
    await p.click('#quick [type="submit"]');
    await p.waitForSelector('#folded');
    assert.equal(await p.locator('#results #folded').count(),width<=850?1:0);
    const ui=await p.locator('.paper-face').evaluateAll(nodes=>nodes.map(el=>Array.from(el.children,v=>v.lastChild.textContent)));
    const mirror=pair=>right?[...pair].reverse():pair;
    assert.equal(ui.length,total/2);
    for(const [i,face] of ui.entries()){
     const a=pages[i],b=pages[total-1-i];
     assert.deepEqual(face,mirror(i%2?[a,b]:[b,a]));
    }
    const view=()=>p.locator('.mini-book b').allTextContents();
    assert.deepEqual(await view(),mirror([pages.at(-1),pages[0]]));
    if(out&&before&&n===14)await p.locator('.workbench').screenshot({path:path.join(out,'booklet-'+(right?'rtl':'ltr')+'-320.png')});
    const next=p.getByRole('button',{name:'Next spread'});
    if(total<=16){
     for(let i=1;i<total/2;i++){
      await next.click();assert.deepEqual(await view(),mirror(pages.slice(2*i-1,2*i+1)));
     }
     await next.click();assert.deepEqual(await view(),mirror([pages.at(-1),pages[0]]));
    }else{
     await p.getByRole('button',{name:'Previous spread'}).click();
     assert.deepEqual(await view(),mirror(pages.slice(-3,-1)));
    }
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.imposition').scrollWidth<=document.querySelector('#sheet-map').clientWidth+1));
    if(process.env.AXE_PATH&&before){
     const issues=await p.evaluate(async()=> (await axe.run({preload:false,runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes[0].target]));
     assert.deepEqual(issues,[]);
    }
    await p.selectOption('.paper-test select',before?'a4':'letter');
    const [d]=await Promise.all([p.waitForEvent('download'),p.click('.paper-test button')]);
    const file=await d.path();verify(fs.readFileSync(file,'latin1'),total,ui.flat(),!before);
    if(out)await d.saveAs(path.join(out,d.suggestedFilename()));
    await p.fill('[name="pages"]','201');
    assert(await p.locator('#results').isHidden());assert.equal(await p.locator('#folded,.paper-test').count(),0);
    await p.click('#quick [type="submit"]');assert(await p.locator('#results').isHidden());
    count++;
   }
  }
  assert.deepEqual(errors,[]);
  console.log(count,'booklet, reading order, reset and PDF cases passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
