// Capture actual text tracks in a blank player. Development dependencies are Playwright Core, Sharp and Chrome.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {room,variants} from './comparison.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright-core'), sharp=require('sharp');
const dir=process.argv[2]||'caption-examples', output=process.argv[3]||'captures';
const renderer=resolve(process.argv[4]||'./render');
const width=1280,height=720, prefix=Buffer.from('P5\n1280 720\n255\n');
const file=name=>readFileSync(join(dir,name),'utf8');
const results=[];
mkdirSync(output);
async function capture(name,source) {
  // Exact grayscale crop of the caption. No retyping, resizing or bidirectional text processing.
  const {data,info}=await source.greyscale().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,width);assert.equal(info.height,height);
  let l=width,r=-1,t=height,b=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[y*width+x]){
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  assert(l<=r&&t<=b,'Empty frame');
  if (l===0||r===width-1||t===0||b===height-1) console.warn(name,'touches an edge. Check for clipping.');
  const crop={left:l,top:t,width:r-l+1,height:b-t+1};
  await sharp(data,{raw:{width,height,channels:1}}).extract(crop).greyscale().png().toFile(join(output,name+'.png'));
  results.push({name,...crop});
}
for (const id of ['room-label','line-breaks']) {
  for(let i=1;i<=3;i++) {
    const r=spawnSync(renderer,[String(i)],{input:file(id+'.ass')});
    if(r.error)throw r.error;
    assert.equal(r.status,0,r.stderr.toString());
    if(i===1)console.log(r.stderr.toString().trim());
    assert(r.stdout.subarray(0,prefix.length).equals(prefix));
    assert.equal(r.stdout.length,width*height+prefix.length);
    await capture((id==='room-label'?'ass':'wrap')+i,sharp(r.stdout.subarray(prefix.length),{raw:{width,height,channels:1}}));
  }
}
const browser=await chromium.launch({channel:'chrome'});
try {
  console.log('Chrome',browser.version());
  const p=await browser.newPage({offline:true,viewport:{width,height},deviceScaleFactor:1});
  p.setDefaultTimeout(18000);
  await p.setContent('<meta charset="utf-8"><style>body{margin:0;background:black}video{display:block;width:1280px;height:720px}video::cue{font:56px Arial;color:white;background:black}</style><video muted playsinline></video>');
  await p.evaluate(async vtt=>{
    const cv=document.createElement('canvas');cv.width=1280;cv.height=720;
    const ctx=cv.getContext('2d'), video=document.querySelector('video');
    video.srcObject=cv.captureStream(12);
    const track=document.createElement('track');
    track.kind='subtitles';track.srclang='ar';track.label='Arabic';
    const loaded=new Promise((ok,fail)=>{track.onload=ok;track.onerror=()=>fail(Error('WebVTT failed'))});
    track.src=URL.createObjectURL(new Blob([vtt],{type:'text/vtt'}));
    video.appendChild(track);track.track.mode='showing';
    await loaded;
    function frame(){
      ctx.fillStyle='#000';ctx.fillRect(0,0,1280,720);requestAnimationFrame(frame);
    }
    frame();await video.play();
  },file('room-label.vtt'));
  for(const [i,part] of variants.entries()){
    await p.waitForFunction(n=>document.querySelector('video').currentTime>=4*n+1,i);
    const current=()=>p.evaluate(()=>[...document.querySelector('track').track.activeCues].map(c=>c.text));
    const target=[part.prefix+room+part.suffix];
    assert.deepEqual(await current(),target);
    const snapshot=await p.screenshot();
    assert.deepEqual(await current(),target);
    await capture('web'+(i+1),sharp(snapshot));
  }
} finally {await browser.close()}

if (process.argv[5]) {
  // Pass local file paths. The test never needs a video from a customer.
  const work=mkdtempSync(join(tmpdir(),'caption-check-'));
  const video=join(work,'black.y4m');
  try {
    const frame=Buffer.concat([Buffer.from('FRAME\n'),Buffer.alloc(width*height,16),Buffer.alloc(width*height/2,128)]);
    writeFileSync(video,'YUV4MPEG2 W1280 H720 F2:1 Ip A1:1 C420jpeg\n',{flag:'wx'});
    for(let i=0;i<24;i++)appendFileSync(video,frame);
    const subtitles=pathToFileURL(resolve(dir,'room-label.srt')).href;
    const r=spawnSync(resolve(process.argv[5]),[video,subtitles],{cwd:work,timeout:60000});
    if (r.error)throw r.error;
    assert.equal(r.status,0,r.stderr.toString());
    console.log(r.stderr.toString().trim());
    for(let i=1;i<=3;i++){
      const bytes=readFileSync(join(work,'vlc'+i+'.pgm'));
      assert(bytes.subarray(0,prefix.length).equals(prefix));
      assert.equal(bytes.length,width*height+prefix.length);
      await capture('vlc'+i,sharp(bytes.subarray(prefix.length),{raw:{width,height,channels:1}}));
    }
  } finally {rmSync(work,{recursive:true,force:true})}
}
writeFileSync(join(output,'frames.json'),JSON.stringify(results,null,2)+'\n');
console.log(results.map(r=>r.name+' '+r.width+'x'+r.height).join(', '));
