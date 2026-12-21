// node render.cjs OUTPUT_DIR [path/to/unzipped/subtitle-sync] with FFMPEG and playwright-core
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core'),{spawn,execFileSync}=require('node:child_process'),{once}=require('node:events');
const out=path.resolve(process.argv[2]||'Last-Ferry'),skill=process.argv[3];
const FF=process.env.FFMPEG||'ffmpeg',duration=46,fps=12,rate=48000;
fs.mkdirSync(out,{recursive:true});
function put(name,data){fs.writeFileSync(path.join(out,name),data)}
const exercise=require('./case.cjs');
function makeCase(){
 if(skill){
  const fixture=fs.readFileSync(path.join(skill,'assets/section.json'));
  const data=JSON.parse(fixture);
  const result=JSON.parse(execFileSync(process.execPath,[path.join(skill,'scripts/run.mjs'),'--stdin'],{input:fixture}));
  assert.deepEqual(result.selection,{first:3,last:4,total:5,offsetMs:2000});
  put('01-before.srt',data.srt);put('02-after.srt',result.text)
 }
 return exercise(['01-before.srt','02-after.srt'].map(name=>fs.readFileSync(path.join(out,name),'utf8')));
}
function signals(markers){
 const pcm=Buffer.alloc(duration*rate*2);
 for(const [i,at] of markers.entries()){
  const hz=[523.251,659.255,783.991,659.255,523.251][i];
  for(let j=0;j<rate*2;j++){
   const u=j/rate,v=2*Math.PI*hz*u;
   const gain=Math.min(1,u/.004)*Math.min(1,(2-u)/.2);
   const y=.245*Math.sin(v)*Math.exp(-u*2.8)+.082*Math.sin(v*2.006)*Math.exp(-u*4.8)+.038*Math.sin(v*3.02)*Math.exp(-u*7)+.072*Math.sin(v*.5)*Math.exp(-u*2.3);
   pcm.writeInt16LE(Math.round(32767*y*gain),(at*rate+j)*2)
  }
 }
 return pcm
}
async function render(markers){
 const audio=path.join(out,'markers.pcm');
 fs.writeFileSync(audio,signals(markers),{flag:'wx'});
 const browser=await chromium.launch({channel:'chrome',headless:true});
 let enc;
 try {
  const p=await browser.newPage({offline:true});
  await p.setContent('<canvas></canvas>');
  await p.addScriptTag({path:path.join(__dirname,'harbour.js')});
  await p.evaluate(m=>{const c=document.querySelector('canvas'),draw=ferryFilm(c,m);window.shot=t=>{draw(t);return c.toDataURL().split(',')[1]}},markers);
  const video=path.join(out,'last-ferry.mp4');
  const codec=process.env.VIDEO_CODEC||'h264_videotoolbox';
  enc=spawn(FF,['-hide_banner','-loglevel','error','-n','-f','image2pipe','-framerate',String(fps),'-vcodec','png','-i','pipe:0',
   '-f','s16le','-ar',String(rate),'-ac','1','-i',audio,'-vf','scale=1440:810:flags=neighbor:out_color_matrix=bt709,fps=24',
   '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v',codec,
   ...(codec==='h264_videotoolbox'?['-allow_sw','1']:[]),'-b:v','2600k','-g','24','-pix_fmt','yuv420p','-tag:v','avc1',
   '-c:a','aac','-b:a','112k','-movflags','+faststart','-metadata','title=Last Ferry | A subtitle timing exercise',
   '-metadata','artist=Pixel Zeus and Creative Dinesh',video],{stdio:['pipe','ignore','inherit']});
  const finished=once(enc,'close');enc.stdin.on('error',()=>{});
  for(let f=0;f<duration*fps;f++){
    const bytes=Buffer.from(await p.evaluate(x=>window.shot(x),f/fps),'base64');
    if(f===24*fps)put('crossing.png',bytes);
    if(enc.exitCode!==null)throw Error('Video encoder stopped');
    if(!enc.stdin.write(bytes))await once(enc.stdin,'drain')
  }
  enc.stdin.end();
  const [status]=await finished;assert.equal(status,0,'Encoding failed');
  console.log(path.basename(video),fs.statSync(video).size,'bytes. Lamp and sound on',markers)
 }finally{if(enc&&enc.exitCode===null)enc.kill();await browser.close();fs.unlinkSync(audio)}
}
(async()=>{
 const cues=makeCase();
 if(process.env.HTML_ONLY!=='1')await render(cues.after.map(c=>c.start));
 const src=path.join(__dirname,'practice.html');
 if(fs.existsSync(src)){
   const content=fs.readFileSync(src,'utf8');
   assert(content.includes('%%CUES%%'));
   put('index.html',content.replace('%%CUES%%',()=>JSON.stringify(cues).replaceAll('<','\\u003c')))
 }
})().catch(e=>{console.error(e.message);process.exitCode=1})
