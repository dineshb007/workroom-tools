import test from 'node:test';
import assert from 'node:assert/strict';
import group from './web-ai.mjs';
import {sample,evaluate} from './core.mjs';
const use=(id,edits)=>{
 const t=group.find(x=>x.id===id);
 return evaluate(t,{...sample(t),...edits});
};
test('context · exact fits and missing counts',()=>{
 assert.equal(use('context-budget',{extra:592})['Tokens spare'],0);
 assert.throws(()=>use('context-budget',{limit:'1.2'}));
 assert.throws(()=>use('context-budget',{extra:''}));
});
test('weights · binary and decimal units differ',()=>{
 assert.equal(use('model-weight-size',{count:1,two:8})['Second size in GiB'],0.931323);
});
test('classifications · agreement can be wrong',()=>{
 assert.equal(use('model-answer-check',{items:'a|b|b'})['Agreed but wrong'],'1');
 assert.throws(()=>use('model-answer-check',{items:'a|b|'}));
});
test('inference · avoid mixing measurements from two calls',()=>{
 assert.throws(()=>use('inference-speed',{total:1}));
 assert.equal(use('inference-speed',{total:2400000000})['Other time in seconds'],0);
});
test('paths · case and trailing slash matter',()=>{
 const r=use('compare-site-paths',{old:'/shop\n/a\n/a',next:'/shop/\n/A'});
 assert.equal(r['Unchanged paths'],0);assert.equal(r['Repeated lines ignored'],1);
 assert.throws(()=>use('compare-site-paths',{next:'//other.example'}));
});
test('links · keep duplicate keys, encodings, fragments and literal plus signs',()=>{
 const link='https://example.org/?v=1+2&%75tm_id=js&v=a%2Bb&fbclid=z#?utm_a=x';
 assert.equal(use('clean-share-link',{link})['Clean link'],'https://example.org/?v=1+2&v=a%2Bb#?utm_a=x');
 assert.throws(()=>use('clean-share-link',{link:'https://name@example.org/'}));
 assert.throws(()=>use('clean-share-link',{link:'javascript:void(0)'}));
});
test('slugs · keep accents on non-Latin text and resolve earlier suffixes',()=>{
 assert.equal(use('page-slugs',{titles:'hotel-2\nHôtel\nhotel\nدبي'})['Proposed slugs'],'hotel-2\nhotel\nhotel-3\nدبي');
 assert.throws(()=>use('page-slugs',{titles:'---'}));
});
test('headings · returning to a parent is fine',()=>{
 assert.equal(use('heading-order',{outline:'h1 List\nH2 Top\nh3 One\nh2 Other'})['Level jumps'],0);
 assert.throws(()=>use('heading-order',{outline:'h8 Example'}));
});
test('spreadsheet · preserve leading zeros and empty outside cells',()=>{
 const a=JSON.parse(use('sheet-to-json',{sheet:'A\tB\n\t0002\n001\t\n'}).JSON);
 assert.deepEqual(a,[{A:'',B:'0002'},{A:'001',B:''}]);
 assert.throws(()=>use('sheet-to-json',{sheet:'A\tA\n1\t2'}));
});
test('image exports · deduplicate effective widths',()=>{
 assert.equal(use('responsive-images',{sizes:'200,400',width:380})['Widths in pixels'],'200, 380');
 assert.throws(()=>use('responsive-images',{sizes:'0,300'}));
});
