import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {locateCSV} from '../lib/locations.mjs';
import reports from '../docs/csv-rows/row-report.cjs';
import cases from '../docs/csv-rows/cases.cjs';

const read=name=>readFileSync(new URL('../docs/csv-rows/'+name,import.meta.url),'utf8');
const recorded=JSON.parse(read('examples.json'));

test('Each hotel order is on the advertised physical line, with both faults present',()=>{
 assert.equal(recorded.length,4);
 assert.equal(new Set(recorded.map(x=>x.input)).size,4);
 for(const {split,blank,input,line} of recorded){
  assert.equal(line,3+Number(split)+Number(blank));
  const {rows}=locateCSV({csv:input});
  assert.deepEqual(rows.filter(row=>row[0]===line).map(r=>[r[1],r[5]]),[[7,'Unexpected quote'],[12,'Too many fields']]);
  if(split && blank)assert.equal(input,read('orders.csv'));
 }
});

test('Three recorded imports per file point to the same returned key',()=>{
 for(const {modes,blank} of recorded){
  assert.deepEqual(Object.keys(modes),['whole','chunk','step']);
  assert.deepEqual(modes.whole.original,[['InvalidQuotes',2+Number(blank)],['TooManyFields',1]]);
  assert.equal(modes.chunk.original.filter(e=>e[0]==='InvalidQuotes').length,blank?2:3);
  for(const m of Object.values(modes))assert.deepEqual(m.proposal,[['InvalidQuotes',1],['TooManyFields',1]]);
 }
});

test('Row report counts callback rows without returning cell text or changing the errors',()=>{
 const faulty=Object.freeze({type:'Quotes',code:'InvalidQuotes',row:99,message:'private value'});
 const engine={parse(text,options){
  assert.equal(text,'example');
  assert.equal(options.skipEmptyLines,true);
  assert.equal(options.header,true);
  options.step({errors:[]});
  options.step({errors:[faulty,{type:'FieldMismatch',code:'TooManyFields',row:1}]});
  options.step({errors:[{type:'Delimiter',code:'UndetectableDelimiter'}]});
 }};
 assert.deepEqual(reports.rowReport(engine,'example'),{count:3,issues:[
  {code:'InvalidQuotes',dataIndex:1,dataRow:2},{code:'TooManyFields',dataIndex:1,dataRow:2}
 ]});
 assert.throws(()=>reports.rowReport(engine,null),TypeError);
});

test('Saved comparison agrees with the independent matrix dimensions',()=>{
 const {inputs,modes,scores}=JSON.parse(read('comparison.json'));
 const generated=[...cases.samples()];
 assert.equal(inputs,144);
 assert.equal(new Set(generated.map(f=>JSON.stringify([f.options,f.input]))).size,inputs);
 assert.equal(modes,13);
 assert.deepEqual(scores.map(s=>s.comparisons),[inputs*modes,inputs*modes]);
 assert.deepEqual(scores.map(s=>[s.passed,s.dataChanges]),[[368,0],[1872,0]]);
});
