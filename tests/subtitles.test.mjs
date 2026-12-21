import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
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
