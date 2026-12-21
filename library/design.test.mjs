import {test} from 'node:test';
import assert from 'node:assert/strict';
import architecture from './architecture.mjs';
import engineering from './engineering.mjs';
import design from './design.mjs';

const instruments = [...architecture, ...engineering, ...design];
const byId = new Map(instruments.map(tool => [tool.id,tool]));
const run = (id, fields) => byId.get(id).run(fields);

test('Thirty unique tools have matching examples and usable flat outputs', () => {
  assert.deepEqual([architecture.length,engineering.length,design.length,byId.size],[10,10,10,30]);
  for (const tool of instruments) {
    const sample = Object.fromEntries(tool.fields.map(([key,,,value]) => [key,value]));
    const result = tool.run(sample);
    assert.deepEqual(tool.run(sample), result);
    assert.equal(String(result[tool.example[0]]), tool.example[1], tool.id);
    assert.ok(Object.keys(result).length >= 2 && Object.keys(result).length <= 8, tool.id);
    assert.ok(Object.values(result).every(v => Number.isFinite(v) || (typeof v === 'string' && v.length > 0)), tool.id);
  }
});

test('Plan references can represent both enlargement and reduction', () => {
  const result = run('plan-reference-measure',{known:0.1,reference:200,line:42});
  assert.equal(result['Estimated distance'],'0.021 m');
  assert.equal(result['Approximate scale on this copy'],'1:0.5');
});

test('Sheet planner admits an exact portrait fit and rejects unavailable space', () => {
  const values = {paper:'A4',width:1.9,height:2.77,border:10,strip:0};
  const result = run('plan-sheet-scale',values);
  assert.equal(result.Sheet,'A4 · Portrait');
  assert.equal(result['View scale'],'1:10');
  assert.equal(result['Unused width and height'],'0 mm × 0 mm');
  assert.throws(() => run('plan-sheet-scale',{...values,strip:300}), /Reduce/);
  assert.throws(() => run('plan-sheet-scale',{...values,width:10000,height:10000}), /No scale/);
});

test('Scale bar ticks include zero and the full length without accumulated rounding', () => {
  const result = run('plan-scale-bar',{denominator:75,length:1,parts:3});
  assert.equal(result['Position from zero → label'].split('\n').length,4);
  assert.match(result['Position from zero → label'],/^0 mm → 0 m[\s\S]*13.3333 mm → 1 m$/);
  assert.throws(() => run('plan-scale-bar',{denominator:10000,length:0.1,parts:30}), /0.1 mm/);
});

test('Note heights use model units, deduplicate denominators and reject scale notation', () => {
  const args = {printed:3,unit:'Metres',list:'100, 200, 100'};
  assert.equal(run('plan-note-heights',args)['Text heights'],'1:100 → 0.3 m\n1:200 → 0.6 m');
  assert.throws(() => run('plan-note-heights',{...args,list:'1:50'}), /whole denominators/);
});

test('Schedule preserves small repeated areas and flags a target overrun', () => {
  const result = run('room-area-schedule',{target:1,list:'Niche | 3 | 0.333\r\nDesk | 2 | 0.501'});
  assert.equal(result['Over target by'],'1.001 m²');
  assert.equal(result.Rooms,5);
  assert.throws(() => run('room-area-schedule',{target:1,list:'Space | 1.5 | 2'}), /Line 1/);
  assert.throws(() => run('room-area-schedule',{target:1,list:Array(101).fill('X | 1 | 1').join('\n')}), /100/);
});

test('A missing corner leaves the enclosing perimeter intact', () => {
  const args = {width:4,depth:3,cutWidth:1,cutDepth:2};
  const result = run('l-shaped-room',args);
  assert.equal(result['Floor area'],'10 m²');
  assert.equal(result['Full wall run including returns'],'14 m');
  assert.throws(() => run('l-shaped-room',{...args,cutWidth:4}), /smaller/);
});

test('A full opening may cover the face, excessive dimensions or totals are refused', () => {
  const wall = {width:4,height:3};
  assert.equal(run('elevation-opening-area',{...wall,openings:'2 | 2 | 3'})['Net wall face'],'0 m²');
  assert.throws(() => run('elevation-opening-area',{...wall,openings:'1 | 5 | 1'}), /extends/);
  assert.throws(() => run('elevation-opening-area',{...wall,openings:'3 | 2 | 3'}), /combined/);
  assert.throws(() => run('elevation-opening-area',{...wall,openings:'2 | NaN | 1'}), /Line 1/);
});

test('A single frame has no internal gap and an overfull row reports its shortfall', () => {
  const args = {width:500,frame:300,count:1,gap:100};
  assert.equal(run('wall-frame-positions',args)['Centres from left'],'1 → 250 mm');
  assert.throws(() => run('wall-frame-positions',{...args,count:2}), /200 mm too wide/);
});

test('Furniture fit handles perfect contact after margins and negative clearance', () => {
  const args = {width:402,depth:302,itemWidth:400,itemDepth:300,margin:1};
  assert.equal(run('furniture-footprint-fit',args)['Fitting positions'],'As drawn');
  assert.equal(run('furniture-footprint-fit',{...args,margin:2})['Fitting positions'],'Neither');
  assert.throws(() => run('furniture-footprint-fit',{...args,margin:151}), /whole space/);
});

test('Register grows past the minimum width and rejects exhausted numbering', () => {
  const args = {start:99,prefix:'GA/',digits:2,revision:'B',titles:'First\nSecond'};
  assert.equal(run('drawing-sheet-register',args)['Last sheet'],'GA/100');
  assert.throws(() => run('drawing-sheet-register',{...args,start:999999}), /999999/);
  assert.throws(() => run('drawing-sheet-register',{...args,revision:'A B'}), /codes/);
});

test('Nearest fraction rounds half marks up, carries into whole inches and handles zero', () => {
  for (const [length,want] of [[0,'0 in'],[3.175,'1/4 in'],[23.9,'1 in'],[31.75,'1 1/4 in']]) {
    assert.equal(run('draft-fractional-inches',{length,division:'1/4'})['Nearest mark'],want);
  }
});

test('Fractional inch lists accept mixed numbers and reject malformed fractions', () => {
  assert.equal(run('workshop-inch-list',{list:'1\n3 1/2\n0.5'})['Combined length'],'127 mm');
  for (const list of ['2/0','2/2','-1','3/2','2 3/8 in','1\n\n2']) {
    assert.throws(() => run('workshop-inch-list',{list}), /length|non-empty/);
  }
});

test('Coordinate offsets retain their sign and identify a downward line', () => {
  const points = {x1:-3,y1:12,x2:-3,y2:-8};
  const result = run('draft-point-offsets',points);
  assert.equal(result['Vertical change'],'-20 mm');
  assert.equal(result['Direction from positive X'],'270°');
  assert.equal(result['Midpoint (X, Y)'],'(-3 mm, 2 mm)');
  assert.throws(() => run('draft-point-offsets',{...points,y2:12}), /different points/);
});

test('A circular pattern wraps negative starting angles and excludes the repeated end', () => {
  const result = run('draft-circular-pattern',{diameter:10,count:4,start:-90,direction:'Anticlockwise'});
  assert.equal(result['Mark · angle → X, Y'],'1 · 270° → 0 mm, -5 mm\n2 · 0° → 5 mm, 0 mm\n3 · 90° → 0 mm, 5 mm\n4 · 180° → -5 mm, 0 mm');
});

test('Semicircle is the maximum minor arc', () => {
  const result = run('draft-arc-from-chord',{span:20,rise:10});
  assert.equal(result.Radius,'10 mm');
  assert.equal(result.Sweep,'180°');
  assert.equal(result['Curve length'],'31.41593 mm');
  assert.throws(() => run('draft-arc-from-chord',{span:20,rise:10.1}), /half/);
});

test('Chained movements retain decimal precision across a reversal', () => {
  const args = {start:-0.3,moves:'+0.1\n0.2\n-0.15',expected:-0.15};
  assert.equal(run('draft-chain-dimensions',args)['Final minus expected'],'0 mm');
  assert.throws(() => run('draft-chain-dimensions',{...args,moves:'4\n3mm'}), /Movement 2/);
});

test('Stock allowance covers the final piece and preserves partial last-length remainder', () => {
  const args = {stock:1,reserve:0.1,piece:0.2,allowance:0.1,needed:5};
  const result = run('workshop-stock-lengths',args);
  assert.equal(result['Stock lengths needed'],2);
  assert.equal(result['Total usable remainder'],'0.3 mm');
  assert.equal(result['Blanks on last length'],2);
  assert.throws(() => run('workshop-stock-lengths',{...args,stock:0.3}), /must fit/);
});

test('Kits account for zero stock, surplus and repeated names', () => {
  const result = run('workshop-kit-shortages',{kits:4,parts:'Rings | 2 | 0\nCaps | 1 | 7'});
  assert.equal(result['Complete kits from stock'],0);
  assert.equal(result['Missing for planned batch'],'Rings × 8');
  assert.equal(result['Surplus against planned batch'],'Caps × 3');
  assert.throws(() => run('workshop-kit-shortages',{kits:2,parts:'Cap | 1 | 0\nCAP | 1 | 0'}), /Combine/);
});

test('Workshop queue omits a check after the final batch', () => {
  const args = {quantity:10,batch:10,setup:20,each:4,check:20};
  assert.equal(run('workshop-batch-duration',args)['Total time'],'1 h 0 min');
  assert.equal(run('workshop-batch-duration',{...args,quantity:20})['Total time'],'2 h 20 min');
});

test('Parts comparison distinguishes code case, decreases, additions and removals', () => {
  const args = {before:'B | 10\nQ | 3',after:'B | 7\nq | 1'};
  const result = run('draft-parts-list-changes',args);
  assert.equal(result['Quantity changes'],'B · 10 → 7 (-3)');
  assert.equal(result.Added,'q × 1');
  assert.equal(result.Removed,'Q × 3');
  assert.throws(() => run('draft-parts-list-changes',{...args,after:'Q | 2\nQ | 3'}), /Combine/);
});

test('Booklet printing mirrors both faces and uses each input page exactly once', () => {
  const args = {pages:8,binding:'Right',padding:'After last page'};
  assert.equal(run('booklet-page-pairs',args)['Sheet order from outside in'],
    'Sheet 1 · front 1 | 8 · back 7 | 2\nSheet 2 · front 3 | 6 · back 5 | 4');
  for (const pages of [2,3,4,5,9,10,199,200]) {
    for (const padding of ['Before back cover','After last page']) {
      const result = run('booklet-page-pairs',{...args,pages,padding,binding:'Left'});
      const order = result['Sheet order from outside in'].replaceAll(/Sheet \d+/g,'');
      assert.deepEqual(order.match(/\d+/g).map(Number).sort((a,b)=>a-b), Array.from({length:pages},(_,i)=>i+1));
      assert.equal((order.match(/blank/g)||[]).length,Math.ceil(pages/4)*4-pages);
    }
  }
});

test('A single column ignores gutters and margins cannot exhaust the width', () => {
  const args = {width:100,left:12,right:8,columns:1,gutter:80};
  assert.equal(run('layout-column-guides',args)['Column edges from left'],'1 · 12 mm to 92 mm');
  assert.throws(() => run('layout-column-guides',{...args,columns:2}), /margins/);
});

test('An exact inch-high frame includes both boundary baselines when allowed', () => {
  const args = {height:25.4,first:12,leading:12,bottom:0};
  assert.equal(run('layout-baseline-grid',args)['Baseline positions'],6);
  assert.equal(run('layout-baseline-grid',{...args,bottom:60})['Baseline positions'],1);
  assert.throws(() => run('layout-baseline-grid',{...args,bottom:61}), /exceed/);
});

test('Label layout requires only internal gaps, including decimal-size labels', () => {
  const args = {width:1.1,height:1.1,labelWidth:0.3,labelHeight:0.3,gap:0.1,quantity:10};
  const result = run('print-label-grid',args);
  assert.equal(result['Labels per sheet'],9);
  assert.equal(result['Unused places on last sheet'],8);
  assert.throws(() => run('print-label-grid',{...args,labelWidth:2}), /must fit/);
});

test('Paper weight uses physical sheets and square metres', () => {
  const result = run('print-paper-mass',{width:500,height:1000,gsm:100,sheets:20,copies:50});
  assert.equal(result['Full run'],'50 kg');
  assert.equal(result['One sheet'],'50 g');
});

test('Roll fold reverses the narrower flap and detects non-positive panels', () => {
  const args = {width:300,reduction:6,side:'Right'};
  const result = run('print-roll-fold',args);
  assert.equal(result['Outside guides from left'],'102 mm and 204 mm');
  assert.equal(result['Inside guides from left'],'96 mm and 198 mm');
  assert.throws(() => run('print-roll-fold',{...args,reduction:150}), /smaller/);
});

test('Right-bound cover places the front on the left of the outside artwork', () => {
  const result = run('print-cover-spine',{width:100,height:200,spine:20,binding:'Right'});
  assert.equal(result['Flat trimmed cover'],'220 mm × 200 mm');
  assert.equal(result['Spine edges from left'],'100 mm and 120 mm');
  assert.equal(result['Outside artwork from left'],'Front · spine · back');
});

test('A type scale rounds each unrounded step independently and refuses zero', () => {
  const args = {base:10,ratio:1.25,below:1,above:2,precision:'1 pt'};
  assert.equal(run('design-type-scale',args)['Rounded sizes'],'Step -1 → 8 pt\nBase → 10 pt\nStep +1 → 13 pt\nStep +2 → 16 pt');
  assert.throws(() => run('design-type-scale',{...args,below:0,above:0}), /at least/);
  assert.throws(() => run('design-type-scale',{...args,below:8,ratio:2}), /zero/);
});

test('Tint swatches include both endpoints, round channels and validate hex input', () => {
  const args = {colour:'ff8000',towards:'Black',steps:2};
  const result = run('design-tint-swatches',args);
  assert.equal(result['First new swatch'],'#804000');
  assert.match(result['Swatch list'],/#000000 · RGB 0, 0, 0$/);
  assert.throws(() => run('design-tint-swatches',{...args,colour:'#fff'}), /six hexadecimal/);
  assert.throws(() => run('design-tint-swatches',{...args,colour:'#000000'}), /already/);
});

test('Artwork handover matches names independently of case and ignores unrelated extras', () => {
  const args = {names:'A.v2\nB',formats:'.PDF,svg',files:'a.V2.pdf\nB.SVG\nB.pdf\nextra.jpg\nB.PDF'};
  const result = run('design-artwork-delivery',args);
  assert.equal(result['Matching files'],3);
  assert.equal(result['Missing exports'],'A.v2.svg');
  assert.equal(result['Other distinct names'],1);
  assert.throws(() => run('design-artwork-delivery',{...args,formats:'pdf,PDF'}), /repeated/);
  assert.throws(() => run('design-artwork-delivery',{...args,files:'folder/file.pdf'}), /folders/);
});
