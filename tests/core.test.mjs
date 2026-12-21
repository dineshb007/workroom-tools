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
