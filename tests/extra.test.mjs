import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tools} from '../site/catalog.mjs';
import {report} from './benchmark.mjs';
import {extractJSON} from '../lib/json.mjs';
import {intervalReport} from './intervals.mjs';
import {redirects,readCSV,toCSV} from '../lib/tables.mjs';
const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url));
const command=(args,input='')=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',input});
test('all CLI samples round-trip through JSON parameter input',()=>{
 for(const t of tools){
  const example=command([t.id,'--input-example']);
  const direct=command([t.id,'--sample']);
  const run=command([t.id,'--stdin'],example.stdout);
  assert.equal(run.status,0,run.stderr);
  assert.ok(run.stdout.length);
  assert.equal(run.stdout,direct.stdout);
 }
});
test('CLI validation writes no partial output',()=>{
 for(const [args,value] of [[['json-extract','-'],'{bad}'],[['unknown'],''],[['booking-overlap','--stdin'],'null']]){
  const r=command(args,value);
  assert.equal(r.status,1);assert.equal(r.stdout,'');assert.ok(r.stderr);
 }
});
test('benchmark has declared totals and each result is accounted for',()=>{
 const {totals,detail}=report();
 assert.equal(detail.length,28);
 assert.deepEqual(totals.map(r=>r.slice(1)),[[4,2,8,11,3],[6,2,6,11,3],[11,0,3,13,1]]);
});
test('no accidental inline citation, duplicate escaped names or silent truncation',()=>{
 for (const response of ['See [1] for more.','An example {"hello":true}','{"\\u0061":true,"a":2}','['.repeat(49)+']'.repeat(49)])
  assert.throws(()=>extractJSON({response}));
});
test('valid JSON remains equivalent for nested strings and objects',()=>{
 for(let i=0;i<80;i++){
  const payload={s:'😀\\\n"#'+i, nested:[true,false,null,{},[{x:'{[,]}'},{}]],n:i/13};
  const result=extractJSON({response:JSON.stringify(payload)});
  assert.deepEqual(JSON.parse(result.text),payload);
 }
});
test('CSV handles quoted line breaks, commas, Unicode text and quotes',()=>{
 const rows=[['A','B'],['Fern, "small"','one\ntwo'],['ゼウス','Null'],['مرحبا','café']];
 assert.deepEqual(readCSV(toCSV(rows)).rows.map(r=>r.fields),rows.slice(1));
});
test('compare every pair of January windows in a small independent night set',()=>{
 const result=intervalReport();
 assert.equal(result.pairs,441);
 assert.deepEqual(result.counts,{'Same dates':21,'Overlap':280,'Turnover':70,'Gap':70});
 assert.deepEqual(result.mismatches,[]);
});
test('small redirect maps match a simple independent traversal',()=>{
 for(let code=0;code<256;code++){
  const to=[0,1,2,3].map(i=>(code>>(i*2))&3);
  const csv='from,to\n'+to.map((x,i)=>'/'+i+',/'+x).join('\n');
  for(const row of redirects({csv}).rows) assert.equal(row[3],'Loop');
 }
});
