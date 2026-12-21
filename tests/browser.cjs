const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const root=path.resolve(__dirname,'../dist');
const url=name=>pathToFileURL(path.join(root,name)).href;
const shots=process.env.SCREENSHOTS;
const expected={
 'csv-locator':'2 issues · 3 records',
 'headerless-csv':'2 records · 2 columns',
 'booking-overlap':'1 overlapping pair · 1 turnover',
 'subtitle-sync':'3 cues retimed',
 'sku-audit':'1 collision group · 1 blank',
 'redirect-map':'4 blocked rows · 1 chain',
 'json-extract':'One valid JSON object',
 'shift-handover':'1 urgent · 3 open',
 'meeting-overlap':'3 shared start times',
 'print-size':'479.245 PPI · meets target',
 'utm-builder':'2 tagged links',
 'scope-change':'AED 450.00 extra'
};
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
  const {tools}=await import('../site/catalog.mjs');
  for (const width of [320,390,768,900,1280,1500]) {
   const p=await browser.newPage({viewport:{width,height:950},reducedMotion:'reduce'});
   p.setDefaultTimeout(4000);
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected network request');});
   async function layout(page){
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(overflow<=1,page+' overflow at '+width+': '+overflow);
    assert.equal(await p.locator('h1').count(),1);
    await p.locator('script[type="application/ld+json"]').evaluate(el=>JSON.parse(el.textContent));
    if(shots && [320,390,1280].includes(width)&&['index','booking-overlap','meeting-overlap','scope-change','json-study'].includes(page)){
      fs.mkdirSync(shots,{recursive:true});
      await p.screenshot({path:path.join(shots,page+'-'+width+'.png'),fullPage:true});
    }
   }
   await p.goto(url('index.html'));
   await layout('index');
   await p.locator('[data-filter="Creative"]').click();
   assert.equal(await p.locator('.tool:visible').count(),2);
   await p.fill('#search','invalid-keyword');
   assert.ok(await p.locator('#empty').isVisible());
   await p.click('#reset');
   assert.equal(await p.locator('.tool:visible').count(),tools.length);
   await p.goto(url('json-study/index.html'));
   await layout('json-study');
   for (const {id,fields,sample} of tools){
    await p.goto(url(id+'/index.html'));
    await p.locator('#before [data-example]').click();
    assert.equal(await p.locator('#headline').textContent(),expected[id],id+' '+await p.textContent('#status'));
    await layout(id);
    if(width===1280 || width===390) {
     const promise=p.waitForEvent('download');
     await p.locator('#actions button').first().click();
     const dl=await promise, data=fs.readFileSync(await dl.path(),'utf8');
     const value=await p.inputValue('#result');
     assert.equal(data.replaceAll('\r\n','\n'),value,id);
     if(id==='json-extract') assert.match(data,/9007199254740993/);
     if(id==='subtitle-sync') assert.match(data,/00:05:12,000/);
     if(fields.some(f=>f.accept)) {
      const file=fields.find(f=>f.accept);
      await p.locator('input[type=file]').first().setInputFiles({name:'example.txt',mimeType:'text/plain',buffer:Buffer.from(sample[file.name])});
      await p.waitForFunction(()=>document.getElementById('status').textContent.includes('Loaded'));
      await p.click('.submit button');
      assert.equal(await p.textContent('#headline'),expected[id]);
     }
     if(fields.some(f=>f.fields)){
      const before=await p.locator('.entry').count();
      await p.click('.add');assert.equal(await p.locator('.entry').count(),before+1);
      await p.locator('.remove').last().click();assert.equal(await p.locator('.entry').count(),before);
     }
     if(id==='subtitle-sync'){
      await p.click('#clear');
      await p.click('#try-section');
      assert.equal(await p.textContent('#headline'),'2 cues moved 2 s later');
      await p.locator('#srt').evaluate(e=>{
       e.setSelectionRange(e.value.indexOf('Two tickets'),e.value.indexOf('Almost home')+6);
      });
      await p.click('#mark-cues');
      assert.equal(await p.inputValue('[name=cue-first]'),'2');
      assert.equal(await p.inputValue('[name=cue-last]'),'4');
      assert.ok(await p.isHidden('#after'));
      await p.click('.submit button');
      assert.equal(await p.textContent('#headline'),'3 cues moved 2 s later');
      await p.fill('[name=cue-last]','');
      await p.click('.submit button');
      assert.equal(await p.textContent('#headline'),'4 cues moved 2 s later');
      await p.fill('[name=cue-last]','4');
      await p.fill('[name=cue-seconds]','12');
      await p.click('.submit button');
      assert.match(await p.textContent('#status'),/Cues 4 and 5/);
      assert.equal(await p.locator('#actions button').count(),0);
      await p.click('#clear');
      await p.click('#try-overlaps');
      assert.equal(await p.textContent('#headline'),'1 overlap to review');
      assert.match(await p.textContent('.cue-plot'),/3 ms together/);
      const [report]=await Promise.all([p.waitForEvent('download'),p.click('#actions button')]);
      assert.equal(report.suggestedFilename(),'subtitle-overlaps.csv');
      const csv=fs.readFileSync(await report.path(),'utf8');
      assert.match(csv,/"00:00:02,000","00:00:02,003","3"/);
      assert.doesNotMatch(csv,/raining/);
      await p.fill('[name=from1]','0:00:00');
      await p.fill('[name=to1]','0:00:01');
      await p.click('.submit button');
      await layout(id+' shifted');
      assert.match(await p.textContent('.cue-plot'),/00:00:03,000/);
      assert.match(await p.inputValue('#result'),/raining/);
      assert.equal(await p.getByText('Overlap CSV',{exact:true}).count(),1);
      await p.click('#check-overlaps');
      assert.match(await p.textContent('.cue-plot'),/00:00:02,000/);
      await p.fill('[name=srt]',sample.srt);
      await p.click('#check-overlaps');
      assert.equal(await p.textContent('#headline'),'No overlaps found');
      assert.equal(await p.locator('.cue-plot').count(),0);
     }
     if(id==='json-extract'){
      await p.fill('#response','{"x":"<img src=x onerror=alert(1)>"}');
      await p.click('.submit button');assert.equal(await p.locator('#after img').count(),0);
      await p.fill('#response','{"x":1,"x":2}');await p.click('.submit button');
      assert.match(await p.textContent('#status'),/Duplicate/);
     }
    }
    await p.click('#clear');
    assert.ok(await p.locator('#after').isHidden(),id);
    assert.equal(await p.inputValue('#result'),'');
   }
   assert.deepEqual(errors,[]);
   await p.close();
   console.log(width+'px · 14 pages, 12 tools, no external requests or JS errors');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
