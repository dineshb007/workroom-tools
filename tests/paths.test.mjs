import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectPath as inspect} from '../lib/svg-path.mjs';

const sample='M50 42V10L10 42m46 0 0-24 24 24M5 47H85L76 55H13Z';
const geometry=p=>p.parts.map(({start,end})=>[start,end]);
function same(d){
 const p=inspect(d),q=inspect(p.fixed),b=inspect(p.blind);
 assert.equal(q.changes,0);
 assert.equal(q.fixed,p.fixed);
 assert.deepEqual(geometry(q),geometry(p));
 assert.equal(b.changes,0);
 assert.equal(p.parts.length,b.parts.length);
 for(const [i,g] of p.parts.entries()){
  const unpack=s=>s.split(' ').map(Number);
  const delta=unpack(g.shift),goal=unpack(b.parts[i].start);
  unpack(g.start).forEach((v,k)=>assert(Math.abs(v+delta[k]-goal[k])<1e-9));
 }
 return p;
}
test('closing two sails by itself displaces the second start by 40 units',()=>{
 const p=same(sample);
 assert.deepEqual([p.changes,p.moved],[2,1]);
 assert.deepEqual(p.parts.map(g=>g.shift),['0 0','40 0','0 0']);
 assert.match(p.fixed,/Z M56 42 l0 -24 l24 24Z/);
 assert.equal(inspect(p.blind).parts[1].start,'96 42');
});
test('the four drawings and the recorded measurements match the lesson',()=>{
 const read=name=>readFileSync(new URL('../docs/svg-path/'+name,import.meta.url),'utf8');
 const study=JSON.parse(read('results.json'));
 const [original,blind,fixed,reference]=study.rows.map(row=>read(row.name).match(/ d="([^"]+)"/)[1]);
 const p=inspect(original);
 assert.equal(p.blind,blind);
 assert.equal(p.fixed,fixed);
 assert.deepEqual(geometry(inspect(fixed)),geometry(inspect(reference)));
 assert.deepEqual(study.rows.map(r=>[r.widthMm,Number(r.areaMm2.toFixed(2))]),[[80,712.69],[115,1500],[80,1500],[80,1500]]);
 assert.equal(study.sameTrianglesIgnoringOrderAndWinding,true);
});
test('the closed output stays within the input limit',()=>{
 assert.equal(inspect(inspect('M0 0'+'H2'.repeat(1998)).fixed).changes,0);
 assert.throws(()=>inspect('M0 0'+'H2'.repeat(1999)),/closed version/);
});
test('an open path can already end where it started',()=>{
 const p=same('M5 7L9 2 5 7m1,2h4z');
 assert.equal(p.changes,1);assert.equal(p.moved,0);assert.equal(p.parts[1].rebase,false);
 assert.equal(inspect('m.3.2L1 2z').fixed,'m.3.2L1 2z');
});
test('zero, negative, fractional and relative moves stay exact',()=>{
 assert.match(same('m.2 .001h-.4m.5 1.002 1 1').fixed,/M0.3 1.003 l1 1Z/);
 assert.match(same('M1e2 +.5L0 0m-1e-9-8L0 3').fixed,/M-0.000000001 -8/);
 assert.match(same('M1 2l.1-.8m.2-.2h10').fixed,/M1.3 1 h10Z/);
});
test('retains line, curve, shorthand and compact arc flags',()=>{
 for(const [cmd,x,y] of [['L7 8',7,8],['H7',7,0],['V8',0,8],['C1 2 3 4 7 8',7,8],['S3 4 7 8',7,8],
   ['Q2 3 7 8',7,8],['T7 8',7,8],['A5 4 30 017 8',7,8]]){
  for(const c of [cmd,cmd.toLowerCase()]){
   const p=same('M0 0'+c+'m10 20 1 2');
   assert.equal(p.parts[1].start,(x+10)+' '+(y+20));
  }
 }
 assert.equal(same('M9 1a3 4 0 10-3-.5m0 1 1 1').parts[1].start,'6 1.5');
});
test('multiple moves, existing closures, empty subpaths, and commands after Z',()=>{
 for(const d of ['M0 0H2m1 0m3 2h4','M1 2L4 5z l7 1 2 4m1 1v-4','M0 0L1 2m5 4h2z l6 5m2 1v1','M0 0L1 1Z Z M4 4z','M2 3h4M4 8v1','m0 0 2 2 3-1m2 6 -5-1z','M1 2Q2 3 4 5m8 2c1 2 3 4 5 6m1 2l4 5m.1 2H0'])same(d);
});
test('invalid or unsupported data produces no partial output',()=>{
 for(const d of ['',null,'Z','M2 3','M3 2,','L3 4','M,1 2L3 4','M0 0L1,','M0 0 L1,,4','M2 3Z2 4','M0 0A-1 2 3 1 1 2 3','M0 0A1 2 3 2 0 1 2',
   'M0 0L1 2e+','M0 0H.1234567891','M0 0L1e85 1','M0 0B1 2','<svg onload=alert(1)>','M0 0H1ſ3 4 5 6','M999999 0h2','M0 0'+'H2'.repeat(2000),'M0 0L1 1'+' '.repeat(64000)])assert.throws(()=>inspect(d),String(d).slice(0,58));
});
