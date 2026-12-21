// Optional release step. Render the public examples without opening a visitor's browser or data.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync:read,writeFileSync:write,mkdirSync}=require('node:fs');
const {chromium}=require('playwright-core');
const path=require('node:path');
const examples={
 'booking-overlap':['Same-day turnover','1'],
 'subtitle-sync':['Middle cue','05:12'],
 'sku-audit':['Code to review','001A'],
 'redirect-map':['Blocked rows','4'],
 'json-extract':['Order ID','9007199254740993'],
 'shift-handover':['First task','08:30'],
 'meeting-overlap':['Possible starts','3'],
 'print-size':['Photo cropped','33.3%'],
 'utm-builder':['Link anchor kept','#gift'],
 'scope-change':['Extra cost','AED 450'],
 'csv-locator':['Line to check','2'],
 'headerless-csv':['Codes preserved','001, 002']
};
const notes=[
 ['', 'Workroom', 'Free browser tools','A small fix for a spreadsheet, a booking or a video. Try an example, then use your own file.','edit','#ff7944','Tools','114','Run in your browser'],
 ['skills','Downloads','Free agent skills','Pick one job and download the files for Claude or Codex. Each skill includes an example.','braces','#b7d9fa','Skills','118','Individual downloads'],
 ['learn','Beginner guide','How does AI work?', 'Change a few words. Watch a language model choose what comes next.','braces','#cbb7ff','Prompt','My room is…','Which word comes next?'],
 ['first-chat','Beginner guide','Your first local AI chat','Try a chat on your own computer. Does the model keep the zeros in a booking number?','barcode','#ff703b','Example','0042','Booking reference'],
 ['problems','Open problems','What keeps going wrong?', 'Show me one small example. Share it on GitHub or start a private project enquiry.','edit','#cbdb80','Step 01','A → B','What did you expect?'],
 ['pixel-animation','Animation / Pixel Zeus','Pixel Zeus Universe','A courier, a thunderbolt and a bright idea. Watch the same scene at two frame rates.','subtitles','#efbaff','Motion','10 / 30','Frames per second'],
 ['srt-precision','Video / Field note','One millisecond too soon','Two captions look joined in the editor. Why do they overlap in the exported file? Move the marker to see.','subtitles','#cbb7ff','Timing','1 ms','Shared by two captions'],
 ['research','Research','What I tested','Get the examples, repeat the tests and see where the answers went wrong.','edit','#ffb9ce','Notes','10','Field notes'],
 ['csv-rows','Data / CSV imports','Which row do I fix?','One hotel order. Two warnings. See why a row in the import can have a different number in the file.','turn','#ffcf55','File line','5','Imported row 2'],
 ['last-ferry','Film / Subtitle practice','Last Ferry','Two lines appear before the light comes on. Move them, watch again and check your SRT.','subtitles','#cbb7ff','Move','+2 s','Cues 3 and 4'],
 ['caption-order','Film / Arabic captions','Which side is B-204 on?','A room number and a full stop changed sides. See the frames and check a line in your own player.','subtitles','#ddcfff','One line','12s','Three ways to play it'],
 ['svg-path','Design / SVG','The sail that moved','Close a gap without moving the next shape. Try a sailboat or paste one path from your own drawing.','edit','#90d2e0','Shift','+40','Drawing units'],
 ['team-order','Local AI / Field note','Two votes for the wrong team','A guest asks about a date. Both answers say Maintenance. Would a second vote catch a mistake?','bell','#ffcf94','Test','512','Local replies'],
 ['local-lab','Local AI lab','It works. Is it right?', 'Can a small model send a towel request to the right hotel team? See what changed when I reversed the choices.','bell','#cbb7ff','Test','24','Model replies'],
 ['json-study','Technical note','When valid JSON changes your data','The last digit of a customer ID changes. Try the same file in JavaScript and check the result.','braces','#ffcf5b','Before','9007199254740993','Original customer ID'],
 ['csv-notes','Technical note','Two CSV warnings, one row','Which line needs fixing when two error messages give you different row numbers?','turn','#97ceff','Example','2','Line to check'],
 ['matrix-notes','Technical note','The cost of checking for zero','How many entries sit below the diagonal? Compare the number of checks with measured time.','braces','#cbdb80','Count','n(n−1)/2','Entries below the diagonal']
];
(async()=>{
 const {all,home,skillTotal}=await import('../library/catalogue.mjs');
 const {stamp,esc}=await import('./layout.mjs');
 const stage=process.argv[2];
 assert(/^ship(?:-[\w-]+)?\/pages$/.test(stage));
 const root=path.resolve(__dirname,'..',stage);
 const css=read(path.join(__dirname,'previews.css'),'utf8');
 const cards=all.map(t=>{
  const [label,value]=examples[t.id]||t.example;
  assert(label && value!==undefined && typeof label==='string');
  return [t.path.slice(0,-1),t.group,t.title,t.summary,t.icon,t.color,'Example',String(value),label];
 });
 notes[0][7]=String(all.length);
 notes[1][7]=String(skillTotal);
 cards.push(...notes);
 const ids=new Set();
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1,offline:true});
  const pages=[];
  mkdirSync(path.join(root,'cards'));
  for(const [slug,group,title,summary,icon,color,badge,value,label] of cards){
   const id=slug.split('/').pop()||'home';
   assert(/^[a-z0-9-]+$/.test(id)&&!ids.has(id));ids.add(id);
   const book=id==='booklet-page-pairs';
   const fullTitle=title+(/[.?!]$/.test(title)?'':'.');
   const file=path.join(root,slug,'index.html');
   const html=read(file,'utf8');
   const source='<meta property="og:image" content="'+home+'workroom.png">';
   assert(html.includes(source) && html.includes('rel="canonical" href="'+home+(slug?slug+'/':'')+'"'),id);
   const picture='cards/'+id+'.png';
   await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><style>${css}</style>
    <header><div class="brand"><b>CD</b>creative<br>dinesh.</div><span>Workroom.</span></header>
    <main><article><small>${esc(group)}</small><h1>${esc(fullTitle)}</h1><p>${esc(summary)}</p></article>
    <aside style="--tint:${color}" class="${book?'book':''}"><div><small>${esc(badge)}</small>${stamp({icon})}</div>
    <strong>${book?'<b>14</b><b>1</b>':esc(value)}</strong>
    <footer>${book?'Outside covers':esc(label)}</footer></aside></main></html>`);
   const check=await page.evaluate(()=>{
    const $=q=>document.querySelector(q);
    function fit(tag,min,overflow){
     const el=$(tag);let size=parseInt(getComputedStyle(el).fontSize);
     while(overflow(el)&&size>min)el.style.fontSize=--size+'px';
     return !overflow(el);
    }
    return [
     fit('h1',58,e=>e.scrollWidth>e.clientWidth||$('article').offsetHeight>401),
     fit('strong',26,e=>e.scrollWidth>e.clientWidth||e.offsetHeight+$('footer').offsetHeight>162),
     $('aside').scrollHeight<=$('aside').clientHeight && $('article').scrollWidth<=$('article').clientWidth,
     document.documentElement.scrollWidth===1200&&document.documentElement.scrollHeight===630
    ];
   });
   assert(check.every(Boolean),id+' '+check);
   const motion=id==='pixel-animation',ferry=id==='last-ferry';
   if(motion||ferry){
    const art=read(path.join(root,slug,ferry?'crossing.png':'art/olympus-tall.webp')).toString('base64');
    await page.evaluate(async ({data,ferry})=>{
     const img=document.createElement('img');
     img.src='data:image/'+(ferry?'png':'webp')+';base64,'+data;
     img.style.cssText='width:100%;height:100%;object-fit:cover;object-position:center 37%';
     if(ferry){img.style.objectPosition='60% center';img.style.imageRendering='pixelated'}
     await img.decode();
     const aside=document.querySelector('aside');
     aside.style.cssText='padding:0;overflow:hidden;background:#0d1026';
     aside.replaceChildren(img);
    },{data:art,ferry});
   }
   const bytes=await page.screenshot({path:path.join(root,picture),type:'png'});
   assert(bytes.readUInt32BE(16)===1200&&bytes.readUInt32BE(20)===630);
   const alt=title+' — '+(ferry?'The bow lamp lights up on a pixel ferry crossing the harbour at sunset.':motion?'Zeus holds a gold lightning bolt above a city in the clouds.':book?'Outside covers of a 14-page booklet, 14 on the left and 1 on the right.':badge+'. '+label+' · '+value.replace(/\s+/g,' '));
   const metadata=[
    ['og:image',home+picture],['og:image:type','image/png'],['og:image:width','1200'],['og:image:height','630'],['og:image:alt',alt],
    ['og:site_name','Workroom by Creative Dinesh'],['twitter:image',home+picture],['twitter:image:alt',alt]
   ].map(([key,v])=>'<meta '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+esc(v)+'">').join('\n');
   pages.push([file,html.replace(source,()=>metadata)]);
  }
  assert.equal(pages.length,read(path.join(root,'sitemap.xml'),'utf8').split('<loc>').length-1);
  for(const [file,html] of pages)write(file,html);
  console.log(pages.length+' page previews checked at 1200 × 630.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
