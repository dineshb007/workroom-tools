import {test} from 'node:test';
import assert from 'node:assert/strict';
import {booking,readCalendar} from '../lib/calendar.mjs';
import {subtitles} from '../lib/subtitles.mjs';
import {inventory, redirects, readCSV, toCSV} from '../lib/tables.mjs';
import {extractJSON} from '../lib/json.mjs';
import {meeting} from '../lib/meeting.mjs';
import {handover,scope,campaigns,printSize} from '../lib/studio.mjs';
const event=(a,b,extra='')=>['BEGIN:VEVENT','DTSTART;VALUE=DATE:'+a,...(b?['DTEND:'+b]:[]),'SUMMARY:Private',' '+ 'entry',extra,'END:VEVENT'].join('\n');
const cal=(...events)=>['BEGIN:VCALENDAR','VERSION:2.0',...events,'END:VCALENDAR'].join('\r\n');
const first=cal(event(20270226,20270303));
test('stays use exclusive checkout and preserve turnovers',()=>{
 const result=booking({first,second:cal(event(20270228,20270302),event(20270303),event(20270309))});
 assert.deepEqual(result.rows.map(x=>x[5]),[2,0]);
 assert.doesNotMatch(JSON.stringify(result),/Private/);
});
test('identical dates are flagged, never silently reconciled',()=>{
 assert.equal(booking({first,second:first}).rows[0][0],'Same dates');
});
const stay=(a,b,id='stay-17@example.invalid',extra='')=>cal(event(a,b,'UID:'+id+'\n'+extra));
test('a moved stay with no shared nights is visible without exposing the identifier',()=>{
 const a=stay(20270102,20270105,'stay-17@ex\n ample.invalid','SEQUENCE:1');
 const b=stay(20270108,20270111,undefined,'SEQUENCE:2');
 for(const [first,second] of [[a,b],[b,a]]){
  const r=booking({first,second});
  assert.equal(r.headline,'0 overlapping pairs · 0 turnovers · 1 date mismatch');
  assert.deepEqual(r.rows[0].slice(0,6),['Separate dates','A1','B1','','',0]);
  assert.match(r.rows[0][6],/2027-01-02 to 2027-01-05 \(revision 1\)/);
  assert.match(r.rows[0][6],/2027-01-08 to 2027-01-11 \(revision 2\)/);
  assert.equal(r.comparison.length,2);
  assert.doesNotMatch(JSON.stringify([r,readCalendar(first)]),/Private|stay-17|example.invalid/);
 }
});
test('a shared ID never hides an overlap, turnover or a second reservation',()=>{
 const first=cal(event(20270102,20270105,'UID:X'),event(20270101,20270104));
 const r=booking({first,second:stay(20270103,20270106,'X')});
 assert.equal(r.headline,'2 overlapping pairs · 0 turnovers · 1 date mismatch');
 assert.deepEqual(r.rows.map(row=>row[5]),[2,1]);
 assert.ok(r.rows.every(row=>row.length===r.cols.length));
 assert.equal(booking({first,second:stay(20270105,20270107,'X')}).headline,'0 overlapping pairs · 1 turnover · 1 date mismatch');
 const same=stay(20270102,20270105,'X');
 const check=booking({first:same,second:same});
 assert.equal(check.headline,'1 overlapping pair · 0 turnovers');
 assert.match(check.rows[0][6],/Same ID and dates/);
 assert.equal(check.comparison,undefined);
});
test('empty, missing, case-different, alarm and transparent IDs do not link stays',()=>{
 const second=stay(20270108,20270111,'abc');
 for (const extra of ['','UID:','UID:ABC','BEGIN:VALARM\nUID:abc\nEND:VALARM','UID:ABC\nSTATUS:CANCELLED','UID:abc\nTRANSP:TRANSPARENT']){
  const first=cal(event(20270102,20270105,extra));
  assert.equal(booking({first,second}).rows.length,0);
 }
 const blank=stay(20270102,20270105,'');
 assert.equal(booking({first:blank,second:stay(20270108,20270111,'')}).rows.length,0);
});
test('a cancellation disagreement survives CSV export but never adds nights, even when files are reversed',()=>{
 const a=stay(20270312,20270315,undefined,'SEQUENCE:1\nSTATUS:CONFIRMED');
 const b=stay(20270312,20270315,'stay-17@ex\n ample.invalid','SEQUENCE:2\nSTATUS:CANCELLED');
 for(const [first,second,active,cancelled] of [[a,b,'A1','B1'],[b,a,'B1','A1']]){
  const r=booking({first,second});
  assert.equal(r.headline,'1 cancellation to check · 0 overlapping pairs · 0 turnovers');
  assert.equal(r.rows.length,1);
  assert.equal(r.cancellationCount,1);
  assert.deepEqual(r.rows[0].slice(0,6),['Cancellation check','A1','B1','','',0]);
  const csv=toCSV([r.cols,...r.rows]);
  assert.ok(csv.includes(active+' active 2027-03-12 to 2027-03-15 (revision 1). '+cancelled+' marked cancelled (revision 2).'));
  assert.doesNotMatch(JSON.stringify([r,readCalendar(second,new Map()),csv]),/Private|stay-17|example.invalid/);
 }
});
test('a cancellation is a reason to review even when older or on different dates, not a reason to infer a winner',()=>{
 const active=stay(20270108,20270111,'abc','SEQUENCE:3');
 const older=stay(20270102,20270105,'abc','SEQUENCE:2\nSTATUS:CANCELLED');
 const r=booking({first:older,second:active});
 assert.equal(r.cancellationCount,1);
 assert.equal(r.comparison,undefined);
 assert.match(r.rows[0][6],/B1 active 2027-01-08 to 2027-01-11 \(revision 3\).*A1 marked cancelled \(revision 2\)/);
 assert.equal(booking({first:older,second:older}).rows.length,0);
 for(const uid of ['','ABC','other']){
  const first=stay(20270108,20270111,uid,'STATUS:CANCELLED');
  assert.equal(booking({first,second:active}).rows.length,0);
 }
 assert.equal(booking({first:cal(),second:active}).rows.length,0);
});
test('cancellations and moved stays keep their original file numbers and sort ahead of unrelated overlaps',()=>{
 const first=cal(event(20270102,20270104,'UID:room'),event(20270105,20270106,'UID:other'));
 const second=cal(event(20270102,20270105,'TRANSP:TRANSPARENT'),event(20270103,20270106,'UID:other'),
                  event(20270102,20270104,'UID:room\nSTATUS:CANCELLED\nSEQUENCE:private'));
 const r=booking({first,second});
 assert.equal(r.headline,'1 cancellation to check · 2 overlapping pairs · 0 turnovers · 1 date mismatch');
 assert.deepEqual(r.rows[0].slice(0,3),['Cancellation check','A1','B3']);
 assert.ok(r.rows.every(row=>row.length===r.cols.length));
 assert.doesNotMatch(JSON.stringify(r),/private|room|UID:/i);
 assert.equal(r.comparison.length,2);
});
test('do not treat scheduling messages and single-instance cancellations as complete snapshots',()=>{
 const first=stay(20270312,20270315);
 for(const method of ['REQUEST','CANCEL','REPLY']){
  const second=first.replace('VERSION:2.0','VERSION:2.0\r\nMETHOD:'+method);
  assert.throws(()=>booking({first,second}),/scheduling message/);
 }
 const exception=stay(20270312,20270315,undefined,'STATUS:CANCELLED\nRECURRENCE-ID;VALUE=DATE:20270312');
 assert.throws(()=>booking({first,second:exception}),/one occurrence/);
 const snapshot=first.replace('VERSION:2.0','VERSION:2.0\r\nMETHOD:PUBLISH');
 assert.equal(booking({first,second:snapshot}).rows[0][5],3);
});
test('keep cancellation counts and active nights independent across 512 small two-file scenarios',()=>{
 const states=['STATUS:CONFIRMED','STATUS:CANCELLED','TRANSP:TRANSPARENT','STATUS:TENTATIVE'];
 for(const a of states)for(const b of states)for(const same of [false,true])for(let offset=0;offset<16;offset++){
  const first=stay(20270302,20270305,'x',a);
  const second=stay(20270301+offset,20270303+offset,same?'x':'y',b);
  const r=booking({first,second});
  const active=s=>s===states[0]||s===states[3];
  const cancelled=same&&((active(a)&&b===states[1])||(active(b)&&a===states[1]));
  const nights=active(a)&&active(b)?[2,3,4].filter(n=>[1+offset,2+offset].includes(n)).length:0;
  assert.equal(r.cancellationCount,Number(cancelled));
  assert.equal(r.rows.reduce((acc,row)=>acc+row[5],0),nights);
 }
});
test('malformed revision metadata is never echoed and duplicate identifiers are rejected',()=>{
 const second=stay(20270108,20270111,'abc','SEQUENCE:0');
 for (const value of ['-1','=4+2','2147483648','1e2','secret']){
  const first=stay(20270102,20270105,'abc','SEQUENCE:'+value);
  const result=booking({first,second});
  assert.doesNotMatch(result.comparison[0].label,/revision/);
  assert.match(result.comparison[1].label,/revision 0/);
 }
 assert.throws(()=>booking({first:stay(20270102,20270105,'abc','UID:abc'),second}),/repeats/);
});
test('all 22,050 pairs in two weeks agree with counting the occupied nights by hand',()=>{
 const spans=[];
 for(let i=0;i<14;i++) for(let j=i+1;j<=14;j++) {
  const block=id=>stay(20270101+i,20270101+j,id);
  spans.push({i,j,nights:Array.from({length:j-i},(_,n)=>i+n),same:block('X'),other:block('x')});
 }
 for(const a of spans) for(const b of spans) for(const shared of [false,true]){
  const r=booking({first:a.same,second:shared?b.same:b.other});
  const n=a.nights.filter(t=>b.nights.includes(t)).length;
  const turn=a.j===b.i||b.j===a.i;
  const moved=shared&&(a.i!==b.i||a.j!==b.j);
  assert.equal(r.rows.length,n||turn||moved?1:0);
  assert.equal(r.rows[0]?.[5]??0,n);
  assert.equal(Boolean(r.comparison),moved);
  assert.equal(/date mismatch/.test(r.headline),moved);
  assert.equal(r.rows[0]?.[0]==='Turnover',turn);
  assert.equal(r.cols.length,shared?7:6);
 }
});
test('cancelled and transparent entries are ignored',()=>{
 assert.equal(readCalendar(cal(event(20261224,0,'STATUS:CANCELLED'),event(20261224,0,'TRANSP:TRANSPARENT'))).skipped,2);
});
test('dates are real and must be supported',()=>{
 for (const pair of [[20230229],[20261214,20261213],['20261224T020000Z'],[20261214,0,'RRULE:FREQ=DAILY'],[20261214,0,'DURATION:P1D']])
  assert.throws(()=>readCalendar(cal(event(...pair))));
 assert.throws(()=>readCalendar('BEGIN:VCALENDAR\nBEGIN:VEVENT'));
});
test('leap day and folded line',()=>{
 assert.equal(readCalendar(cal(event('2024\n 0229'))).stays.length,1);
});
const input={from1:'0:00:10',to1:'0:00:11',srt:'1\r\n00:00:10,000 --> 00:00:12,000\r\nOlá\r\n世界\r\n\r\n2\r\n00:00:20.000 --> 00:00:22.000\r\nHi'};
test('SRT shift preserves cue text and line breaks',()=>{
 const result=subtitles(input);
 assert.match(result.text,/00:00:11,000 --> 00:00:13,000\r\nOlá\r\n世界/);
 assert.equal(result.rows[1][2],'00:00:21,000');
});
test('SRT drift interpolates and extrapolates',()=>{
 assert.equal(subtitles({...input,from2:'0:00:20',to2:'0:00:23'}).rows[1][3],'00:00:25,400');
});
test('SRT rejects negative, partial, malformed and reversed cues',()=>{
 for (const update of [{to1:'00:60:00'},{from1:'0:00:30'},{from2:'0:00:15'},{srt:'1\n00:00:23 --> 00:00:22\nHello'},{srt:'1\n00:00:00 --> 00:00:10'}])
  assert.throws(()=>subtitles({...input,...update}));
});
test('CSV retains original line references and quoted cells',()=>{
 const csv='\uFEFFName,Variant SKU\r\n"a,\n""b""",001\r\nc, 001 \r\nd,1\r\ne,';
 assert.deepEqual(inventory({csv}).rows.map(x=>x[0]),[2,4,6]);
 assert.equal(readCSV(csv).rows[0].fields[0],'a,\n"b"');
});
test('SKU is case-insensitive, ambiguous headers rejected',()=>{
 assert.equal(inventory({csv:'sku\nRed\nRED'}).rows.length,2);
 assert.throws(()=>inventory({csv:'sku,Variant SKU\nA,A'}));
 assert.equal(inventory({csv:'Item,ID\nA,1\nB,2',column:'Id'}).rows.length,0);
});
test('broken CSV fails closed',()=>{
 for (const s of ['a,b\nx','a,b\n"abc','a\n""hi','a\na"b']) assert.throws(()=>readCSV(s));
});
test('spreadsheet-like cells protected, delimiters quoted',()=>{
 assert.equal(toCSV([['=1',' +1','＠a','a,"b']]),'"\'=1","\' +1","\'＠a","a,""b"\r\n');
});
const redirect=rows=>redirects({csv:'from,to\n'+rows}).rows;
test('chains flattened, case and trailing slash preserved',()=>{
 const results=redirect('/a,/A\n/A,/a/\n/b,/a\n/b,/a');
 assert.deepEqual(results[0].slice(3),['Chain',2,'/a/']);
 assert.deepEqual(results[2].slice(3),['Chain + duplicate',3,'/a/']);
});
test('cycles and conflicts taint all upstream rows',()=>{
 const results=redirect('/a,/b\n/b,/c\n/c,/b\n/d,/d\n/e,/f\n/f,/g\n/f,/h');
 assert.deepEqual(results.map(r=>r[3]),['Loop','Loop','Loop','Loop','Conflict','Conflict','Conflict']);
 assert.ok(results.every(r=>r[5]===''));
});
test('no unsupported URLs or dot segments',()=>{
 for(const p of ['//other','https://example.com','/a?b','/../b','/x/%2E./y','/a#b']) assert.throws(()=>redirect('/a,'+p));
});
test('large graph resolves without deep recursion',()=>{
 const csv=Array.from({length:12000},(_,i)=>'/'+i+',/'+(i+1)).join('\n');
 assert.equal(redirect(csv)[0][4],12000);
});
const extract=response=>extractJSON({response}).text;
test('preserves numeric spelling, escape sequences and nested empty containers',()=>{
 const json='{"v":90071992547409931234,"x":1.40e-7,"a":[{},[]],"a1":{"v":"{\\\"}"}}';
 const output=extract('Answer:\n'+json+'\nDone.');
 assert.match(output,/90071992547409931234/);
 assert.match(output,/1\.40e-7/);
 assert.deepEqual(JSON.parse(output),JSON.parse(json));
});
test('duplicate keys, extra values and partial responses are rejected',()=>{
 for (const s of ['{"a":1,"\\u0061":2}','[1,]','{} {}','null','[1','[{}','{}]','[1],false','[1]\n[2]']) assert.throws(()=>extract(s),s);
});
test('wrapped JSON tokens are never executed',()=>{
 assert.equal(JSON.parse(extract('Example\n```json\n{"v":"<script>bad()</script>"}\n```')).v,'<script>bad()</script>');
});
test('timezone conversion respects UK and US summer time',()=>{
 const people=['Asia/Dubai','Europe/London','America/New_York','America/Toronto'].map((zone,i)=>({zone,start:'09:00',end:i?'17:00':'18:00'}));
 assert.equal(meeting({people,date:'2027-01-15',duration:'30'}).rows.length,0);
 const rows=meeting({people,date:'2027-07-15',duration:'30'}).rows;
 assert.equal(rows.length,3);
 assert.deepEqual(rows[0],['2027-07-15 13:00','07-15 17:00','07-15 14:00','07-15 09:00','07-15 09:00']);
});
test('overnight zones keep dates and allow repeated DST hours',()=>{
 const people=[{zone:'America/New_York',start:'01:00',end:'02:00'},{zone:'UTC',start:'23:00',end:'09:00'}];
 assert.equal(meeting({people,date:'2026-11-01',duration:'15'}).rows.length,8);
 assert.throws(()=>meeting({people:[...people,{zone:'foo'}],date:'2026-11-01',duration:'15'}));
});
test('sort handover by priority then time',()=>{
 const task={task:'Test',owner:'Desk',priority:'Today',due:'08:00'};
 const result=handover({title:'Shift A',tasks:[task,{...task,priority:'Urgent',due:'11:00'},{...task,due:'07:00'}]});
 assert.deepEqual(result.rows.map(r=>r[1]),['11:00','07:00','08:00']);
 assert.throws(()=>handover({title:'A',tasks:[{...task,task:'\n'}]}));
});
const dims={px:'3000',py:'2000',width:'10',height:'5',unit:'in',bleed:'0',goal:'300'};
test('effective PPI uses the limiting side and computes crop',()=>{
 const result=printSize(dims);
 assert.match(result.headline,/300 PPI · meets/);
 assert.match(result.note,/25.0%/);
 assert.equal(printSize({...dims,unit:'mm',width:'248',height:'121',bleed:'3'}).rows[0][3],3000);
 assert.throws(()=>printSize({...dims,goal:'0'}));
});
const channel={source:'News Letter',medium:'Email'}, campaign={url:'https://example.com/?q=x&UTM_SOURCE=stale&utm_term=y#top',campaign:'Offer 1',channels:[channel]};
test('normalises campaign tags and replaces all stale tracking',()=>{
 assert.equal(campaigns(campaign).text,'https://example.com/?q=x&utm_source=news-letter&utm_medium=email&utm_campaign=offer-1#top');
 assert.throws(()=>campaigns({...campaign,channels:[channel,channel]}));
 for (const url of ['javascript:alert(0)','https://a:b@example.com/']) assert.throws(()=>campaigns({...campaign,url}));
});
test('change estimates round by line and reject negative/unknown inputs',()=>{
 const q={project:'Cover',request:'print',rate:'15.01',currency:'GBP',items:[{item:'Two sizes',hours:'0.5'}],delay:'1'};
 assert.equal(scope(q).headline,'GBP 7.51 extra');
 assert.throws(()=>scope({...q,rate:'-1'}));
 assert.throws(()=>scope({...q,delay:'1.5'}));
});
