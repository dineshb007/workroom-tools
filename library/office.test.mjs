import {test} from 'node:test';
import assert from 'node:assert/strict';
import group from './office.mjs';
import {evaluate,sample} from './core.mjs';
const [match,tasks]=group;
const audit=(bills,paid)=>evaluate(match,{currency:'USD',bills,paid});
test('payments · keep amounts exact and identifiers distinct',()=>{
 const r=audit('001|0.1\n1|0.2\n2|-3.90','1|.20'.replace('.20','0.20')+'\n001|0.10\n2|-3.9');
 assert.equal(r['Exact pairs'],3);assert.equal(r['Matched total'],'USD -3.60');
 assert.equal(audit('0001|1','1|1')['References for review'],2);
 assert.match(audit('A|1','A|0.99')['Review these references'],/-0\.01/);
});
test('payments · hold duplicates and never assume partial payments settle an invoice',()=>{
 assert.equal(audit('A|2','A|1\nA|1')['Exact pairs'],0);
 assert.equal(audit('A|1\nA|1','A|1')['References for review'],1);
 assert.throws(()=>audit('B|50.009','B|50'));
 assert.throws(()=>audit('A|1','A|20|20'));
});
test('tasks · line references survive sorting and blanks',()=>{
 const r=evaluate(tasks,sample(tasks));assert.equal(r['Details missing on lines'],'4');
 assert.match(r['Task list'].split('\n')[0],/line 5/);
 assert.equal(evaluate(tasks,{notes:'a\n\ntodo||| Check'})['Details missing on lines'],'3');
});
test('tasks · no implicit promises',()=>{
 for(const notes of ['I could do it','TODO|Sam|2026-02-29|Check','TODO only','TODO|Sam||'])assert.throws(()=>evaluate(tasks,{notes}));
});
