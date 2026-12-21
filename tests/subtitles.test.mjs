import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {subtitles} from '../lib/subtitles.mjs';

const example='17\r\n00:00:01,000 --> 00:00:02,003 X1:30\r\nStill raining?\r\n\r\n55\r\n00:00:02,000 --> 00:00:03,000\r\nOnly a little.';
const short=n=>'00:00:00,'+String(n).padStart(3,'0');
const build=pairs=>pairs.map(([a,b],i)=>[i+1,short(a)+' --> '+short(b),'Cue '+i].join('\n')).join('\n\n');
const check=pairs=>subtitles({srt:build(pairs),reviewOnly:true});

test('SRT check reports only file positions and shared time, without dialogue',()=>{
 const r=subtitles({srt:example,reviewOnly:true});
 assert.deepEqual(r.rows,[[1,2,'00:00:02,000','00:00:02,003',3]]);
 assert.equal(r.filename,'subtitle-overlaps.csv');
 assert.doesNotMatch(JSON.stringify(r),/raining|little|X1:30/);
 assert.throws(()=>subtitles({srt:example,reviewOnly:'false'}));
});
test('SRT retiming preserves both cue IDs, text and placement hints, then checks the exported times',()=>{
 const r=subtitles({srt:example,from1:'0:00:00',to1:'0:00:01'});
 assert.deepEqual(r.overlaps.rows,[[1,2,'00:00:03,000','00:00:03,003',3]]);
 assert.equal(r.text,'17\r\n00:00:02,000 --> 00:00:03,003 X1:30\r\nStill raining?\r\n\r\n55\r\n00:00:03,000 --> 00:00:04,000\r\nOnly a little.\r\n');
 assert.deepEqual(subtitles({srt:r.text,reviewOnly:true}).rows,r.overlaps.rows);
});
test('SRT compares rounded output times and reports no collision for touching cues',()=>{
 assert.equal(check([[1,10],[10,12],[13,17]]).rows.length,0);
 const r=subtitles({srt:build([[10,31],[30,54]]),from1:short(0),to1:short(0),from2:short(100),to2:short(25)});
 assert.equal(r.overlaps.total,0);
 assert.equal(r.rows[0][3],r.rows[1][2]);
 assert.equal(check([[1,11],[10,12]]).rows[0][4],1);
});
test('SRT handles nested, duplicate and out-of-order intervals by file position',()=>{
 const r=check([[6,12],[5,8],[1,20],[6,12],[12,19]]);
 assert.deepEqual(r.rows.map(([a,b,,,ms])=>[a,b,ms]),[[3,2,3],[3,1,6],[2,1,2],[3,4,6],[2,4,2],[1,4,6],[3,5,7]]);
});
test('SRT sweep agrees with a separate pair-by-pair reference for 18,336 pairs',()=>{
 const pairs=Array.from({length:192},(_,i)=>[(i*97)%810,(i*97)%810+1+(i*79)%101]);
 const expected=new Map();
 for(const [i,[a,b]] of pairs.entries())for(let j=i+1;j<pairs.length;j++){
   const [c,d]=pairs[j],ms=Math.min(b,d)-Math.max(a,c);
   if(ms>0)expected.set((i+1)+'/'+(j+1),ms);
 }
 const r=check(pairs);
 for(const [a,b,,,ms] of r.rows){
   const key=Math.min(a,b)+'/'+Math.max(a,b);
   assert.equal(ms,expected.get(key),key);
   expected.delete(key);
 }
 assert.equal(expected.size,0);
});
test('SRT dense reports retain exact pair counts while bounding memory',()=>{
 const r=check(Array.from({length:2000},()=>[1,20]));
 assert.equal(r.rows.length,10000);
 assert.equal(r.headline,'1999000 overlaps to review');
 assert.match(r.note,/first 10,000/);
});
test('SRT no-shift CLI sends the overlap CSV to stdout and the count to stderr',()=>{
 const r=spawnSync(process.execPath,['cli.mjs','subtitle-sync','--stdin'],{
  input:JSON.stringify({reviewOnly:true,srt:example}),encoding:'utf8',cwd:new URL('../',import.meta.url)});
 assert.equal(r.status,0);
 assert.match(r.stdout,/"1","2","00:00:02,000","00:00:02,003","3"/);
 assert.doesNotMatch(r.stdout,/raining/);
 assert.match(r.stderr,/1 overlap to review/);
});

const partial=(srt,first,last,offsetMs)=>subtitles({srt,range:{first,last,offsetMs}});
const multilingual='\uFEFF55\r\n00:00:00,500 --> 00:00:01,000\r\nA 🎬\r\n \r\n55\n  00:00:05,000  -->\t00:00:06,000 X1:23\n<i>مرحبا</i>\n line two  \n\n00:00:09.123 --> 00:00:10.999\r終わり ';
test('SRT section uses positions and keeps BOM, mixed newlines, placement hints and dialogue',()=>{
 const r=partial(multilingual,2,2,-750);
 assert.deepEqual(r.selection,{first:2,last:2,total:3,offsetMs:-750});
 assert.equal(r.text,multilingual.replace('05,000','04,250').replace('06,000','05,250'));
 assert.deepEqual(r.rows,[[2,'00:00:05,000','00:00:04,250','00:00:05,250']]);
 assert.match(r.note,/2 cues unchanged/);
});
test('SRT open end moves an entire tail. Overlaps inside it are reported without dialogue',()=>{
 const r=partial(build([[1,5],[12,22],[18,21],[40,50]]),2,undefined,4);
 assert.equal(r.text,build([[1,5],[16,26],[22,25],[44,54]]));
 assert.deepEqual(r.overlaps.rows,[[2,3,short(22),short(25),3]]);
 assert.equal(r.selection.last,4);
 assert.doesNotMatch(JSON.stringify([r.rows,r.overlaps.rows]),/Cue /);
});
test('SRT section checks long cues across both boundaries, including nested neighbours',()=>{
 const pairs=[[0,70],[20,30],[80,85]];
 assert.throws(()=>partial(build(pairs),3,3,-11),/Cues 1 and 3/);
 assert.throws(()=>partial(build(pairs),1,2,11),/Cues 1 and 3/);
 assert.equal(partial(build(pairs),3,3,-10).overlaps.total,1);
 assert.equal(partial(build(pairs),1,2,10).overlaps.total,1);
});
test('SRT section checks every interval against an independent subtitle timeline',()=>{
 const pairs=Array.from({length:16},(_,i)=>[20*i+1,20*i+7+i%6]);
 const srt=build(pairs);
 for(let first=1;first<=pairs.length;first++)for(let last=first;last<=pairs.length;last++){
  for(let delta=-16;delta<=16;delta++)if(delta){
   const expected=pairs.map(([a,b],i)=>i+1>=first&&i+1<=last?[a+delta,b+delta]:[a,b]);
   const bad=expected.some(([a],i)=>a<0||i>0&&expected[i-1][1]>a);
   if(bad)assert.throws(()=>partial(srt,first,last,delta),/before zero|collide/);
   else assert.equal(partial(srt,first,last,delta).text,build(expected));
  }
 }
});
test('SRT section refuses ambiguous input, missing separators and times outside the format',()=>{
 const srt=build([[1,3],[8,11]]), range={first:1,last:2,offsetMs:2};
 for(const invalid of [null,[],{},{first:0},{first:3},{first:2,last:1},{last:3},{last:1.1},
   {first:'1'},{offsetMs:0},{offsetMs:-.1},{offsetMs:NaN},{offsetMs:3600000000},{shift:2}]){
  const data=invalid===null||Array.isArray(invalid)||!Object.keys(invalid).length?invalid:{...range,...invalid};
  assert.throws(()=>subtitles({srt,range:data}));
 }
 assert.throws(()=>subtitles({srt,range,from1:'00:00:01'}),/on its own/);
 assert.throws(()=>subtitles({srt,range,reviewOnly:true}),/on its own/);
 assert.throws(()=>partial('999:59:59,998 --> 999:59:59,999\nFinal.',1,1,1),/999 hours/);
 assert.throws(()=>partial(srt.replace('\n\n','\n'),1,1,2),/blank line/);
 assert.throws(()=>partial(build([[8,11],[1,3]]),1,2,1),/out of order/);
});
test('SRT --section and --stdin preserve exact bytes, including a missing final newline',t=>{
 const dir=mkdtempSync(join(tmpdir(),'workroom-srt-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const file=join(dir,'Original scene.srt');
 writeFileSync(file,multilingual);
 const run=(args,input)=>spawnSync(process.execPath,['cli.mjs','subtitle-sync',...args],{input,cwd:new URL('../',import.meta.url)});
 const expected=Buffer.from(partial(multilingual,2,2,-750).text);
 assert.deepEqual(run(['--section',file,'2','2','-750']).stdout,expected);
 assert.deepEqual(run(['--stdin'],JSON.stringify({srt:multilingual,range:{first:2,last:2,offsetMs:-750}})).stdout,expected);
 assert.deepEqual(run(['--section',file,'2','end','+300']).stdout,Buffer.from(partial(multilingual,2,undefined,300).text));
 for(const shift of ['0.1','5000','+']){
  const r=run(['--section',file,'2','2',shift]);
  assert.equal(r.status,1);
  assert.equal(r.stdout.length,0);
  assert.doesNotMatch(r.stderr.toString(),/مرحبا/);
 }
 assert.deepEqual(readFileSync(file),Buffer.from(multilingual));
});
