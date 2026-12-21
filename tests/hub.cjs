// Optional integration checks, after python3 package.py. Uses playwright-core and installed Chrome.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=pathToFileURL(path.resolve(__dirname,'../ship/offline/Workroom')+'/');
const shots=process.env.SCREENSHOTS;
const report=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../docs/hotel-test.json')));
(async()=>{
 const {all,small,skillTotal}=await import('../library/catalogue.mjs');
 const {checks,checkCommand}=await import('../site/checks.mjs');
 const pageMap=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../docs/fieldbook-pages.json')));
 assert.equal(Object.keys(pageMap).length,114);
 assert.deepEqual(fs.readFileSync(new URL('workroom-fieldbook.pdf',base)),fs.readFileSync(path.resolve(__dirname,'../docs/workroom-fieldbook.pdf')));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[],unwanted=[],failures=[];
 try{
  const p=await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
  p.setDefaultTimeout(4600);
  p.on('pageerror',e=>errors.push([p.url().split('/Workroom/').pop(),e.message]));
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security'))errors.push(m.text().slice(0,180))});
  await p.route(/^https?:/,route=>{unwanted.push(route.request().url());return route.abort()});
  const go=async(slug='',query='')=>{await p.goto(new URL((slug?slug+'/':'')+'index.html'+query,base).href);assert.equal(await p.locator('h1').count(),1,slug)};
  const layout=async slug=>{
   const space=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   if(space>1)failures.push([slug,p.viewportSize().width,space]);
  };
  const capture=async(name,selector)=>{
   if(!shots)return;fs.mkdirSync(shots,{recursive:true});
   await (selector?p.locator(selector):p).screenshot({path:path.join(shots,name+'-'+p.viewportSize().width+'.png'),animations:'disabled'});
  };
  for(const width of [1280,390,320]){
   await p.setViewportSize({width,height:width>600?900:830});
   for(const slug of ['','skills','learn','problems','first-chat','srt-precision','pixel-animation','team-order','local-lab','csv-notes','matrix-notes','research','json-study']){
    await go(slug,slug==='learn'?'?t=11':'');await layout(slug);
    if(width!==320)await capture(slug||'home');
    if(slug==='pixel-animation'){
     await p.waitForSelector('#play:enabled');
     assert.equal(await p.innerText('#counter'),'4.200');
     await p.click('#compare');
     await p.click('#back');assert.equal(await p.innerText('#counter'),'4.100');
     await p.click('[data-fps="30"]');await p.click('#step');
     assert.equal(await p.innerText('#counter'),'4.133');
     await p.click('[data-at="8.2"]');assert.ok(await p.isVisible('.zeus-title'));
     await p.focus('#frame');await p.keyboard.press('Home');
     assert.equal(await p.innerText('#counter'),'0.000');assert.ok(await p.isDisabled('#back'));
     await p.keyboard.press('End');assert.ok(await p.isDisabled('#step'));
     await p.click('#play');await p.waitForFunction(()=>{
      const current=document.querySelector('#frame').valueAsNumber;
      return current>0&&current<100;
     });
     await p.keyboard.press('Escape');assert.equal(await p.innerText('#play'),'Resume');
    }
    if(slug==='srt-precision'){
     assert.equal(await p.textContent('#join-result'),'1 ms overlap');
     await p.focus('#boundary');
     await p.keyboard.press('Home');
     assert.match(await p.textContent('#join-result'),/exactly/);
     for(let n=1;n<=10;n++){
      await p.keyboard.press('ArrowRight');
      const msg=n===10?'Both cues meet exactly.':n<5?n+' ms overlap':(10-n)+' ms gap';
      assert.equal(await p.textContent('#join-result'),msg);
      await p.check('#exact');
      assert.equal(await p.textContent('#join-time'),await p.textContent('#end-time'));
      await p.uncheck('#exact');await p.focus('#boundary');
     }
     await layout('precise subtitles');
    }
    if(!slug||slug==='skills'){
     const count=slug?skillTotal:all.length;
     assert.equal(await p.locator('[data-entry]:visible').count(),count);
     await p.fill('#find','___noResult___');
     assert(await p.isVisible('#no-results'));
     await p.click('#no-results button');
     assert.equal(await p.locator('[data-entry]:visible').count(),count);
     await p.fill('#find','payment match');
     assert(await p.locator('[data-key="payment-match"]').isVisible());
     await p.fill('#find','');await p.selectOption('#sort-group',{index:1});
     assert(await p.locator('[data-entry]:visible').count()<count);
    }
    if(slug==='learn'){
     assert.equal(await p.getAttribute('#walk','data-stage'),'2');
     await capture('walk','#walk');
     await go('learn','?t=11&reduce=1');
     assert(await p.evaluate(()=>document.documentElement.classList.contains('less-motion')));
     await capture('still','#walk');
     await p.click('[data-prompt="1"]');
     await p.click('[data-step="4"]');
     assert.match(await p.innerText('#sentence'),/delayed/);
     await p.click('#advance');
     assert.equal(await p.getAttribute('#walk','data-stage'),'0');
     await p.locator('#temperature').press('End');await p.click('#another');
     assert((await p.innerText('#sampled')).length>10);
     await p.selectOption('#phrase','1');
     assert.equal(await p.locator('#pieces bdi').count(),6);
     await p.click('[data-lanes="16"]');
     for(let j=0;j<4;j++)await p.click('#tick');
     assert(await p.isDisabled('#tick'));await p.click('#reset-grid');
     assert.equal(await p.locator('#tile-grid .done').count(),0);
     await p.selectOption('#depth','16');assert.match(await p.innerText('#memory'),/16 GB/);
     await p.click('[data-quiz="1"]');assert.match(await p.innerText('#quiz-reply'),/Exactly/);
    }
    if(slug==='first-chat'){
     assert.equal(await p.textContent('#room-left'),'Short by 1,024 tokens.');
     await p.click('[data-size="4096"]');
     assert.equal(await p.textContent('#room-left'),'1,024 tokens spare.');
     await p.locator('#planned-tokens').press('ArrowRight');
     await p.locator('#planned-tokens').press('ArrowRight');
     assert.match(await p.textContent('#room-left'),/Exact fit/);
     await p.locator('#planned-tokens').press('End');
     assert.equal(await p.textContent('#room-left'),'Short by 4,096 tokens.');
     assert.equal(await p.getAttribute('#plan-bar','width'),'8192');
     await p.click('#context summary');
     assert.match(await p.textContent('#ctx-cmd'),/--context 8192$/);
     await p.click('#copy-ctx');
     await p.waitForFunction(()=>document.querySelector('#ctx-note').textContent.startsWith('Command '));
     await p.locator('#planned-tokens').press('Home');
     assert.equal(await p.textContent('#ctx-note'),'');
     assert.match(await p.textContent('#ctx-cmd'),/--context 512$/);
     await layout('context example with command');
     await p.click('[data-answer="42"]');assert.match(await p.innerText('#answer-note'),/zeros are missing/);
     await p.click('[data-answer="0042"]');assert.match(await p.innerText('#answer-note'),/Exact match/);
     for(const [value,reply] of [[' 0042 ','Exact match'],['','Enter the fictional'],['Code 0042','extra text'],['<img src=x>','Different reply']]){
      await p.fill('#answer',value);await p.click('#answer-check [type=submit]');assert((await p.innerText('#answer-note')).includes(reply));
     }
     assert.equal(await p.locator('#answer-note img').count(),0);
     await p.click('#answer-check [type=reset]');assert.equal(await p.inputValue('#answer'),'');
     for(const control of await p.locator('.systems summary').all())await control.click();
     await layout(slug+' open');await p.click('#copy-question');
     await p.waitForFunction(()=>document.getElementById('copy-note').textContent.startsWith('Prompt '));
     await p.click('#copy-model');await p.waitForFunction(()=>document.getElementById('model-note').textContent.startsWith('Model name '));
    }
    if(slug==='team-order'){
     assert.equal(await p.innerText('#one'),'Maintenance');
     assert.equal(await p.innerText('#two'),'Maintenance');
     assert.match(await p.innerText('#votes-summary'),/19 changed.*1 of 20.*1 went/);
     await p.selectOption('#order-model','1');
     assert.match(await p.innerText('#votes-summary'),/20 changed.*0 of 20/);
     await p.check('.guest input[value=Bookings]');
     assert.match(await p.innerText('#destination'),/Bookings/);
     await p.check('.guest input[value=Maintenance]');
     assert.match(await p.innerText('#destination'),/front desk/);
     await p.setInputFiles('#own-run',path.resolve(__dirname,'../docs/team-smollm2.json'));
     await p.waitForFunction(()=>document.querySelector('#own-compare').textContent.includes('9 changed'));
     assert.equal(await p.inputValue('#order-model'),'2');
    }
    if(slug==='local-lab'){
     assert.match(await p.textContent('#lab-summary'),/4\/12.*0\/12/);
     await p.selectOption('#mode','flip');assert.equal(await p.locator('#experiment-table tbody tr').count(),9);
     await p.selectOption('#mode','both');assert.match(await p.innerText('#experiment-table'),/No requests/);
     await p.selectOption('#platform','py');assert.match(await p.textContent('#commands'),/py check.py --test/);
     const load=o=>p.setInputFiles('#lab-file',{name:'demo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(o))});
     await load({...report,model:'<img src=x>',rows:report.rows.map(r=>({...r,first:r.expected,reverse:r.expected}))});
     await p.waitForFunction(()=>document.querySelector('#lab-summary').textContent.includes('12/12'));
     assert.equal(await p.locator('#lab-summary img').count(),0);
     await load({...report,rows:[]});
     await p.waitForFunction(()=>document.querySelector('#lab-status').textContent.includes('original 12'));
     await p.click('#reset-lab');assert.match(await p.innerText('#lab-summary'),/4\/12/);
    }
    if(slug==='matrix-notes'){
     await p.click('#correct');assert.match(await p.textContent('#validity'),/upper triangular/);
     await p.locator('#lower').press('Home');assert.match(await p.textContent('#validity'),/40 too low/);
    }
    if(slug==='problems'){
     await p.fill('[name=subject]','Line in file');await p.fill('[name=detail]','user@example.org');
     await p.fill('[name=expected]','Show line 4 & column 2');
     await p.click('#ask [type=submit]');assert(await p.isHidden('#preview'));
     assert.match(await p.innerText('#ask-error'),/contact details/);
     await p.fill('[name=detail]','My <script> test file');await p.click('#ask [type=submit]');
     const url=new URL(await p.getAttribute('#send','href'));
     assert.equal(url.origin+url.pathname,'https://github.com/dineshb007/workroom-tools/issues/new');
     assert.match(url.searchParams.get('body'),/line 4 & column 2/);assert.equal(await p.locator('#preview script').count(),0);
     await p.selectOption('[name=route]','project');assert(await p.isHidden('#preview'));
     await p.click('#ask [type=submit]');assert.match(await p.getAttribute('#send','href'),/^mailto:/);
     await layout('mail draft');await go('problems','?type=project#share');assert.equal(await p.inputValue('[name=route]'),'project');
     for(const route of ['project','private','bug','issue']){
      const privateMail=['project','private'].includes(route);
      if(route!=='project')await p.selectOption('[name=route]',route);
      await p.selectOption('[name=field]','Design');
      await p.fill('[name=subject]','حجم الرسم');
      await p.fill('[name=detail]','يتغير عرض الرسم عند الإغلاق. '.repeat(16));
      await p.fill('[name=expected]','Keep the original width & height.');
      await p.click('#review');
      const blank=privateMail?'mailto:dineshbabariya007@gmail.com':'https://github.com/dineshb007/workroom-tools/issues/new';
      assert.equal(await p.getAttribute('#send','href'),blank);
      assert.match(await p.innerText('#instructions'),/Copy it first/);
      assert.match(await p.innerText('#draft'),/حجم الرسم/);
      await p.click('#edit-draft');assert(await p.locator('[name=subject]').evaluate(e=>e===document.activeElement));
      await p.click('#ask [type=reset]');
      assert.equal(await p.inputValue('[name=route]'),route);
      assert.equal(await p.inputValue('[name=field]'),'Design');
      for(const field of ['subject','detail','expected'])assert.equal(await p.inputValue('[name='+field+']'),'');
      assert(await p.isHidden('#preview'));assert.equal(await p.getAttribute('#send','href'),null);
      assert.equal(await p.innerText('#draft'),'');
      assert.match(await p.innerText('#review'),privateMail?/private email/:/public report/);
     }
     await p.fill('[name=subject]','Keep this draft');
     await p.click('.opening a[href="?type=project#share"]');
     assert.equal(await p.inputValue('[name=route]'),'project');
     assert.equal(await p.inputValue('[name=subject]'),'Keep this draft');
     await p.route('https://api.github.com/**',r=>r.fulfill({json:[{title:'<b>Sample</b>',number:2},{pull_request:{},number:1,title:'Ignore'}],headers:{'access-control-allow-origin':'*'}}));
     await p.click('#fetch');await p.waitForSelector('#public-list a');assert.equal(await p.locator('#public-list a').count(),1);
     assert.equal(await p.locator('#public-list b').count(),0);
     await p.route('https://api.github.com/**',r=>r.abort());
     await p.click('#fetch');await p.waitForFunction(()=>document.querySelector('#load-state').textContent.includes('Couldn'));
    }
   }
   await go('booking-overlap','?example=moved');
   assert.equal(await p.textContent('#headline'),'0 overlapping pairs · 0 turnovers · 1 date mismatch');
   assert.equal(await p.locator('.stay-plot svg rect').count(),2);
   assert.match(await p.textContent('.stay-plot'),/2027-01-08 to 2027-01-11/);
   assert.doesNotMatch(await p.inputValue('#result'),/stay-17|example.org/);
   await layout('moved booking');
   await p.click('#clear');
   assert.equal(await p.locator('.stay-plot').count(),0);
   await p.click('#try-moved');
   assert.equal(await p.locator('.stay-plot').count(),1);
   await p.click('.formtop [data-example]');
   assert.equal(await p.locator('.stay-plot').count(),0);
   await go('booking-overlap','?example=cancelled');
   assert.equal(await p.textContent('#headline'),'1 cancellation to check · 0 overlapping pairs · 0 turnovers');
   assert.match(await p.textContent('.check-cancellation figcaption'),/12 Mar 2027 to 15 Mar 2027/);
   assert.equal(await p.textContent('.active-stay strong'),'Active');
   assert.equal(await p.textContent('.cancelled-stay strong'),'Cancelled');
   assert.match(await p.inputValue('#result'),/A1 active 2027-03-12 to 2027-03-15.*B1 marked cancelled/);
   assert.doesNotMatch(await p.inputValue('#result'),/stay-204|example.org/);
   await layout('cancelled booking');
   await p.click('#clear');
   assert.equal(await p.locator('.check-cancellation').count(),0);
   await p.click('#try-cancelled');
   assert.equal(await p.locator('.check-cancellation').count(),1);
   await p.fill('#second','BEGIN:VCALENDAR');
   assert.equal(await p.locator('#actions button').count(),0);
   assert.equal(await p.inputValue('#result'),'');
   await go('subtitle-sync','?example=overlap');
   assert.equal(await p.textContent('#headline'),'1 overlap to review');
   assert.equal(await p.locator('#table').evaluate(el=>el.scrollHeight-el.clientHeight),0);
   assert.equal(await p.locator('#table td').last().textContent(),'3');
   await p.click('#clear');
   assert.equal(await p.locator('.cue-plot').count(),0);
   for(const [id,c] of Object.entries(checks)){
    await go(id,'?example=check#after');
    assert.equal(await p.textContent('#headline'),c.headline,id);
    assert.equal(await p.textContent('#check-command'),checkCommand,id);
    assert.equal(await p.textContent('#check-title'),c.question);
    assert.equal(await p.locator('#try-check').getAttribute('target'),'_blank');
    assert.deepEqual(JSON.parse(await p.locator('#try-check').getAttribute('data-case')),c.input);
    assert.deepEqual(JSON.parse(fs.readFileSync(new URL('../../skills/'+id+'/assets/check.json',base))),c.input);
    await p.locator('#check summary').click();
    await layout(id+' second example');
   }
   if(width!==390)for(const t of all){
    await go(t.path.slice(0,-1));
    if(width===1280){
     await p.evaluate(()=>{
      history.replaceState(null,'','?draft=private#check');
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:text=>window.testLink=text}});
     });
     await p.click('#copy-link');
     assert.equal(await p.evaluate(()=>window.testLink),'https://dineshb007.github.io/workroom-tools/'+t.path,t.id);
     assert.match(await p.textContent('#link-status'),/copied/);
     if(checks[t.id]){
      await p.click('#copy-command');
      assert.equal(await p.evaluate(()=>window.testLink),checkCommand);
     }
    }
    if(width===320&&['booking-overlap','booklet-page-pairs'].includes(t.id)){
     await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:null}));
     await p.click('#copy-link');
     assert.equal(await p.inputValue('#link-status input'),'https://dineshb007.github.io/workroom-tools/'+t.path);
     await layout(t.id+' blocked clipboard');
     if(checks[t.id]){
      await p.click('#copy-command');
      assert.equal(await p.evaluate(()=>window.getSelection().toString()),checkCommand);
     }
    }
    const link=await p.locator('a.fieldbook').getAttribute('href');
    assert.equal(new URL(link,p.url()).href,new URL('workroom-fieldbook.pdf#page='+pageMap[t.id],base).href,t.id);
    if(!t.category){
     await p.click('#before [data-example]');assert(await p.isVisible('#headline'));
    }else{
     await p.click('#before-run [data-example]');
     const results=await p.locator('#values dd').allTextContents();
     assert.deepEqual(results,Object.values(t.result).map(String),t.id);
     if(width===1280&&['payment-match','sheet-to-json','context-budget'].includes(t.id)){
      const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save-json')]);
      const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
      assert.deepEqual(data,t.id==='sheet-to-json'?JSON.parse(t.result.JSON):t.result);
     }
    }
    await layout(t.id);
    if(t.category){
     await p.click('#clear');assert(await p.isHidden('#results'));
    }
   }
   console.log('Checked width',width);
  }
  await p.goto(new URL('last-ferry/index.html',base).href);
  await p.waitForFunction(()=>document.querySelector('video').readyState>=1);
  assert.equal(await p.locator('video').evaluate(v=>v.duration),46);
  assert.equal(await p.locator('.cue').count(),5);
  for(const [version,target] of [['before',22],['after',24]]){
   await p.click('#'+version);
   assert.deepEqual(await p.locator('video').evaluate(v=>{
    v.pause();
    const {startTime,endTime}=v.textTracks[0].cues[2];
    return [startTime,endTime];
   }),[target,target+2]);
   const file='last-ferry/0'+(version==='before'?1:2)+'-'+version+'.srt';
   await p.locator('#file').setInputFiles(path.resolve(__dirname,'../ship/offline/Workroom',file));
   await p.waitForFunction(s=>document.getElementById('answer').textContent.includes(s),
      version==='before'?'2 seconds early':'All five lines match');
  }
  await layout('last-ferry');
  // The web player has a ZIP link before the subtitle links. Keep each file independent.
  const webFerry=path.resolve(__dirname,'../ship/pages/last-ferry');
  await p.goto(pathToFileURL(path.join(webFerry,'index.html')).href);
  assert.equal(await p.getByText('Offline exercise ↓',{exact:true}).getAttribute('href'),'../downloads/last-ferry.zip');
  for(const name of ['01-before.srt','02-after.srt']){
   const [file]=await Promise.all([p.waitForEvent('download'),p.click('a[download="'+name+'"]')]);
   assert.equal(file.suggestedFilename(),name);
   assert.deepEqual(fs.readFileSync(await file.path()),fs.readFileSync(path.join(webFerry,name)));
  }
  assert.deepEqual(errors,[]);assert.deepEqual(unwanted,[]);assert.deepEqual(failures,[]);
  console.log('Verified',all.length,'tools including',small.length,'compact examples. No unintended network requests.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
