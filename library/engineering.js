'use strict';
(()=>{
function sample(tool) {
 return Object.fromEntries(tool.fields.map(([key,,,value])=>[key,value]));
}
function evaluate(tool,input) {
 if(!input || Array.isArray(input) || typeof input!=='object')throw Error('Give one object of named inputs.');
 const values={};
 for(const [key,label,type,,lo,hi] of tool.fields){
  let s=input[key];
  if(!Object.hasOwn(input,key)||!['string','number'].includes(typeof s)||!String(s).trim())throw Error('Enter a value for '+label+'.');
  s=String(s);
  // Tabs at the edges of a table can represent empty cells.
  if(tool.id!=='sheet-to-json')s=s.trim();
  if(type==='number'||type==='int'){
   if(!/^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[Ee][+-]?\d+)?$/.test(s))throw Error('Use a number for '+label+'.');
   const n=Number(s);
   if(!Number.isFinite(n)||n<lo||n>hi||(type==='int'&&!Number.isSafeInteger(n)))throw Error(label+' needs a '+(type==='int'?'whole number':'number')+' between '+lo+' and '+hi+'.');
   values[key]=n;
  }else{
   if(type==='select'&&!lo.includes(s))throw Error('Choose one of the listed options for '+label+'.');
   if(type==='date'&&(!/^(?:19\d\d|20\d\d|21\d\d)-\d\d-\d\d$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s))throw Error('Use a real date between 1900 and 2199.');
   if(type==='time'&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Use a time such as 14:30.');
   if(s.includes('\u0000')||s.length>(type==='textarea'?30000:300)||(type!=='textarea'&&/[\r\n]/.test(s)))throw Error('Check the length or line breaks in '+label+'.');
   values[key]=s;
  }
 }
 for(const key of Object.keys(input))if(!Object.hasOwn(values,key))throw Error('An input name was not recognised. Check the example.');
 const result=tool.run(values);
 if(!result||typeof result!=='object'||Array.isArray(result)||!Object.keys(result).length||
     Object.values(result).some(v=>typeof v!=='string'&&!Number.isFinite(v)))throw Error('Check the inputs. This combination has no usable result.');
 return result;
}

const round = (value, digits = 4) => Number(value.toFixed(digits));
const mm = value => round(value, 5) + ' mm';
const degrees = value => (value % 360 + 360) % 360;
const angleLabel = value => (round(degrees(value), 5) % 360) + '°';
const duration = minutes => Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min';

function lines(text, limit = 100) {
  const items = text.split(/\r\n?|\n/).map(item => item.trim());
  if (items.length > limit || items.some(item => !item || item.length > 100)) {
    throw Error('Enter 1 to ' + limit + ' non-empty lines, each up to 100 characters.');
  }
  return items;
}

function fractionalLabel(ticks, divisor) {
  const whole = Math.floor(ticks / divisor);
  let remainder = ticks % divisor;
  if (!remainder) return whole + ' in';
  while (remainder % 2 === 0) {
    remainder /= 2;
    divisor /= 2;
  }
  return (whole ? whole + ' ' : '') + remainder + '/' + divisor + ' in';
}

function partsTable(text) {
  const table = new Map();
  lines(text).forEach((line, i) => {
    const [part, ...rest] = line.split('|').map(item => item.trim());
    if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$/.test(part) || rest.length !== 1 || !/^[1-9]\d{0,5}$/.test(rest[0])) {
      throw Error('Line ' + (i+1) + ' needs a part code of up to 40 characters, a | and a quantity of 1–999999.');
    }
    if (table.has(part)) throw Error('Combine repeated quantities for ' + part + ' into one line.');
    table.set(part, +rest[0]);
  });
  return table;
}

const family = [
  {
    id: 'draft-fractional-inches',
    title: 'Find the nearest inch fraction',
    summary: 'Compare a metric dimension with the nearest mark on an inch rule and see the rounding difference in millimetres.',
    prompt: 'My drawing shows 32 mm and my ruler has sixteenths of an inch. Which mark is closest and how far off is it?',
    fields: [
      ['length', 'Drawing length (mm)', 'number', 32, 0, 1000000],
      ['division', 'Smallest inch mark', 'select', '1/16', ['1/2', '1/4', '1/8', '1/16', '1/32', '1/64', '1/128']]
    ],
    steps: [
      'Read the metric dimension and select the smallest mark on your inch scale.',
      'Divide by 25.4, round to the nearest mark and simplify the fraction. Halfway values round up.',
      'Check the signed difference against the original drawing before recording the conversion.'
    ],
    limit: 'A rounded mark is an approximation. Keep the original dimension on the drawing.',
    example: ['Nearest mark', '1 1/4 in'],
    run({length, division}) {
      const divisor = Number(division.split('/')[1]);
      const raw = length / 25.4 * divisor;
      const ticks = Math.round(raw + Number.EPSILON * raw);
      const rounded = ticks / divisor * 25.4;
      return {
        'Nearest mark': fractionalLabel(ticks, divisor), 'Decimal inches': round(length / 25.4, 7) + ' in',
        'Mark in millimetres': mm(rounded), 'Mark minus drawing': round(rounded - length, 8) + ' mm'
      };
    }
  },
  {
    id: 'workshop-inch-list',
    title: 'Convert mixed inch dimensions',
    summary: 'Turn a list of whole, decimal or fractional inch lengths into millimetres and add the full list.',
    prompt: 'I have three sample lengths in inches, 2 3/8, 1/2 and 4.25. I need each in millimetres and a total.',
    fields: [
      ['list', 'One inch length per line, e.g. 2 3/8 or 4.25', 'textarea', '2 3/8\n1/2\n4.25']
    ],
    steps: [
      'Enter inch values without unit symbols. Separate the whole number from a proper fraction with a space.',
      'Convert each fraction to decimal inches and multiply by 25.4 for millimetres.',
      'Read each converted length in the original order and use the total for the combined span.'
    ],
    limit: 'The total adds the listed lengths directly. Any overlaps, gaps and material allowances need separate entries.',
    example: ['Combined length', '180.975 mm'],
    run({list}) {
      let total = 0;
      const converted = lines(list).map((item, i) => {
        const fraction = /^(?:(\d{1,5})\s+)?(\d{1,4})\/(\d{1,4})$/.exec(item);
        let inches;
        if (fraction && +fraction[2] > 0 && +fraction[2] < +fraction[3]) {
          inches = Number(fraction[1] || 0) + +fraction[2] / +fraction[3];
        } else if (/^\d{1,5}(?:\.\d{1,6})?$/.test(item)) {
          inches = Number(item);
        }
        if (!(inches > 0 && inches < 100000)) {
          throw Error('Line ' + (i+1) + ' needs a positive inch length below 100000. Try 3, 3.75, 1/8 or 2 3/8.');
        }
        total += inches;
        return item + ' in → ' + mm(inches * 25.4);
      });
      return {'Lengths in order': converted.join('\n'), 'Combined length': mm(total * 25.4), 'Entries': converted.length};
    }
  },
  {
    id: 'draft-point-offsets',
    title: 'Check two drawing points',
    summary: 'Separate the horizontal and vertical offsets from the direct distance between two marked centres.',
    prompt: 'My first centre is at (12, 18) mm and the second at (42, 58) mm. I need the offsets, direct length and line angle.',
    fields: [
      ['x1', 'First X (mm)', 'number', 12, -1000000, 1000000],
      ['y1', 'First Y (mm)', 'number', 18, -1000000, 1000000],
      ['x2', 'Second X (mm)', 'number', 42, -1000000, 1000000],
      ['y2', 'Second Y (mm)', 'number', 58, -1000000, 1000000]
    ],
    steps: [
      'Read both centres from the same origin with positive X to the right and positive Y upwards.',
      'Subtract the first point from the second and find the diagonal using the two signed offsets.',
      'Compare the required drawing dimension with the matching offset or the direct distance.'
    ],
    limit: 'This is a flat drawing. The angle runs anticlockwise from positive X, with no depth component.',
    example: ['Direct distance', '50 mm'],
    run({x1,y1,x2,y2}) {
      const x = x2 - x1, y = y2 - y1;
      if (x === 0 && y === 0) throw Error('Choose two different points to define a line angle.');
      return {
        'Direct distance': mm(Math.hypot(x,y)), 'Horizontal change': mm(x), 'Vertical change': mm(y),
        'Direction from positive X': angleLabel(Math.atan2(y,x) * 180 / Math.PI),
        'Midpoint (X, Y)': '(' + mm((x1+x2)/2) + ', ' + mm((y1+y2)/2) + ')'
      };
    }
  },
  {
    id: 'draft-circular-pattern',
    title: 'Space marks around a circle',
    summary: 'List angles and centre-relative coordinates for evenly spaced marks on a dial or circular drawing.',
    prompt: 'I am drawing a dial 120 mm across with eight marks starting at the top and going clockwise. What are their coordinates?',
    fields: [
      ['diameter', 'Circle diameter (mm)', 'number', 120, 0.01, 1000000],
      ['count', 'Number of marks', 'int', 8, 2, 180],
      ['start', 'First angle from positive X, anticlockwise (°)', 'number', 90, -360, 360],
      ['direction', 'Order of marks', 'select', 'Clockwise', ['Clockwise', 'Anticlockwise']]
    ],
    steps: [
      'Place the origin at the circle centre, with positive X to the right and positive Y upwards.',
      'Divide 360° by the count and step from the first angle in the chosen direction.',
      'Plot each X and Y offset from the centre. The starting point appears once.'
    ],
    limit: 'Coordinates are rounded to five decimal places in millimetres. Check the first mark and axis directions in your drawing.',
    example: ['Angular spacing', '45°'],
    run({diameter, count, start, direction}) {
      const step = 360 / count;
      const radius = diameter / 2;
      const points = Array.from({length:count}, (_,i) => {
        const angle = start + i * step * (direction === 'Clockwise' ? -1 : 1);
        const radians = angle * Math.PI / 180;
        return (i+1) + ' · ' + angleLabel(angle) + ' → ' + mm(radius * Math.cos(radians)) + ', ' + mm(radius * Math.sin(radians));
      });
      return {
        'Angular spacing': round(step, 5) + '°', 'Straight distance between neighbours': mm(diameter * Math.sin(Math.PI / count)),
        'Mark · angle → X, Y': points.join('\n')
      };
    }
  },
  {
    id: 'draft-arc-from-chord',
    title: 'Trace a circular arc',
    summary: 'Reconstruct the radius and sweep of a circular outline from its straight span and height at the midpoint.',
    prompt: 'I am tracing a circular profile. Its straight chord is 80 mm and the curve rises 20 mm at the middle. What radius should I draw?',
    fields: [
      ['span', 'Straight distance between ends (mm)', 'number', 80, 0.01, 100000],
      ['rise', 'Perpendicular rise at midpoint (mm)', 'number', 20, 0.01, 100000]
    ],
    steps: [
      'Join the two ends with a straight chord and measure the perpendicular rise from its midpoint.',
      'Divide the squared chord by eight times the rise and add half the rise to find the radius.',
      'Use the radius and sweep to redraw the curve, then compare its midpoint with the original.'
    ],
    limit: 'Assumes a circular arc no greater than a semicircle. A shallow rise makes the radius sensitive to measurement error.',
    example: ['Radius', '50 mm'],
    run({span,rise}) {
      if (rise > span / 2) throw Error('Use a rise no greater than half the span for this minor arc.');
      const radius = span * span / (8 * rise) + rise / 2;
      const radians = 4 * Math.atan(2 * rise / span);
      return {
        'Radius': mm(radius), 'Sweep': round(radians * 180 / Math.PI, 6) + '°',
        'Curve length': mm(radius * radians), 'Centre below chord, opposite rise': mm(radius - rise)
      };
    }
  },
  {
    id: 'draft-chain-dimensions',
    title: 'Convert chained drawing dimensions',
    summary: 'Turn consecutive signed distances into coordinates measured from one datum and flag a mismatch at the end.',
    prompt: 'I start at 10 mm and move 25, 35, minus 5 and 40 mm. I expect to finish at 106 mm. What are my positions and the discrepancy?',
    fields: [
      ['start', 'Starting coordinate (mm)', 'number', 10, -1000000, 1000000],
      ['moves', 'One signed movement per line (mm)', 'textarea', '25\n35\n-5\n40'],
      ['expected', 'Expected final coordinate (mm)', 'number', 106, -1000000, 1000000]
    ],
    steps: [
      'Choose a single axis and use negative values for movements in the reverse direction.',
      'Add each movement to the previous coordinate while keeping the original datum.',
      'Compare the final coordinate with the stated endpoint before copying the ordinate dimensions.'
    ],
    limit: 'All movements must follow the same axis. A matching endpoint alone cannot confirm intermediate dimensions.',
    example: ['Final minus expected', '-1 mm'],
    run({start,moves,expected}) {
      let total = 0;
      const points = lines(moves).map((line,i) => {
        if (!/^[+-]?\d{1,7}(?:\.\d{1,4})?$/.test(line) || Math.abs(+line) > 1000000) {
          throw Error('Movement ' + (i+1) + ' must be between −1000000 and 1000000 mm with up to four decimal places.');
        }
        total += Math.round(+line * 10000);
        return (i+1) + ' → ' + mm(start + total / 10000);
      });
      const end = start + total / 10000;
      return {
        'Final coordinate': mm(end), 'Final minus expected': mm(end - expected),
        'Net movement': mm(total / 10000), 'Positions after each movement': points.join('\n')
      };
    }
  },
  {
    id: 'workshop-stock-lengths',
    title: 'Plan equal stock lengths',
    summary: 'Count how many identical blanks fit in each stock length after a fixed reserve and an allowance per blank.',
    prompt: 'I need 25 blanks of 470 mm from 2400 mm lengths. I reserve 20 mm per length and allow 3 mm per blank. How many lengths do I need?',
    fields: [
      ['stock', 'Stock length (mm)', 'number', 2400, 0.1, 100000],
      ['reserve', 'Total set aside per stock length (mm)', 'number', 20, 0, 100000],
      ['piece', 'Finished length per blank (mm)', 'number', 470, 0.1, 100000],
      ['allowance', 'Extra length charged to every blank (mm)', 'number', 3, 0, 10000],
      ['needed', 'Blanks required', 'int', 25, 1, 1000000]
    ],
    steps: [
      'Use one stock size and enter the total end reserve plus the separate allowance for each blank.',
      'Divide usable stock by the length per blank including its allowance, then round capacity down.',
      'Round the required number of lengths up and record how much remains on the last one.'
    ],
    limit: 'This counts a full allowance on every blank, including the last. It excludes defects, mixed lengths and previously saved offcuts.',
    example: ['Stock lengths needed', '5'],
    run({stock,reserve,piece,allowance,needed}) {
      const usable = stock - reserve;
      const unit = piece + allowance;
      const capacity = Math.floor(usable / unit + 1e-10);
      if (capacity < 1) throw Error('One blank with its allowance must fit after the stock reserve.');
      const lengths = Math.ceil(needed / capacity);
      const last = needed - (lengths - 1) * capacity;
      return {
        'Stock lengths needed': lengths, 'Blanks per full length': capacity, 'Blanks on last length': last,
        'Usable remainder on last length': mm(Math.max(0, usable - last * unit)),
        'Total usable remainder': mm(Math.max(0, lengths * usable - needed * unit))
      };
    }
  },
  {
    id: 'workshop-kit-shortages',
    title: 'Check parts for workshop kits',
    summary: 'Find how many complete kits current stock covers and list the shortages for the planned batch.',
    prompt: 'I need 12 kits with two clips and four caps each. I have 19 clips and 50 caps. How many kits can I complete and what is missing?',
    fields: [
      ['kits', 'Kits planned', 'int', 12, 1, 100000],
      ['parts', 'One part per line, name | per kit | in stock', 'textarea', 'Clip | 2 | 19\nCap | 4 | 50']
    ],
    steps: [
      'List every required part once using the same counting unit for demand and stock.',
      'Divide stock by parts per kit and round down. The smallest capacity limits complete kits.',
      'Check the shortage list against stock already reserved for other jobs.'
    ],
    limit: 'Assumes every listed item is usable and freely available. Substitutes and incoming deliveries are excluded.',
    example: ['Complete kits from stock', '9'],
    run({kits,parts}) {
      const seen = new Set(), shortages = [], remaining = [];
      let capacity = Infinity;
      lines(parts).forEach((line,i) => {
        const fields = line.split('|').map(v => v.trim());
        const [part, per, have] = fields;
        if (fields.length !== 3 || !part || !/^[1-9]\d{0,5}$/.test(per) || !/^\d{1,9}$/.test(have)) {
          throw Error('Line ' + (i+1) + ' needs a part name, 1–999999 per kit and 0–999999999 in stock, separated by |.');
        }
        const key = part.toLowerCase();
        if (seen.has(key)) throw Error('Combine all entries for ' + part + ' on one line.');
        seen.add(key);
        capacity = Math.min(capacity, Math.floor(+have / +per));
        const spare = +have - kits * +per;
        if (spare < 0) shortages.push(part + ' × ' + -spare);
        if (spare > 0) remaining.push(part + ' × ' + spare);
      });
      return {
        'Complete kits from stock': capacity, 'Planned kits covered': Math.min(kits,capacity),
        'Missing for planned batch': shortages.join('\n') || 'None', 'Surplus against planned batch': remaining.join('\n') || 'None'
      };
    }
  },
  {
    id: 'workshop-batch-duration',
    title: 'Estimate a workshop batch',
    summary: 'Add setup, per-item work and checks between batches to estimate the time for one sequential work queue.',
    prompt: 'I need to prepare 53 samples in batches of 20. Each batch takes 10 minutes to set up, each sample takes 3 minutes and checks take 5 minutes between batches. How long is the queue?',
    fields: [
      ['quantity', 'Items required', 'int', 53, 1, 1000000],
      ['batch', 'Maximum items per batch', 'int', 20, 1, 1000000],
      ['setup', 'Setup per batch (minutes)', 'int', 10, 0, 10000],
      ['each', 'Work per item (minutes)', 'int', 3, 1, 10000],
      ['check', 'Check between batches (minutes)', 'int', 5, 0, 10000]
    ],
    steps: [
      'Count the items and record the normal batch size and durations in whole minutes.',
      'Allow setup for every batch, work for each item and one check between consecutive batches.',
      'Compare the total with the time available and add any separate delays to the schedule.'
    ],
    limit: 'Assumes one queue with no parallel work, breaks, rework or separate final inspection.',
    example: ['Total time', '3 h 19 min'],
    run({quantity,batch,setup,each,check}) {
      const count = Math.ceil(quantity / batch);
      const work = quantity * each;
      const preparation = count * setup;
      const checks = (count - 1) * check;
      return {
        'Total time': duration(work + preparation + checks), 'Batches': count, 'Items in final batch': quantity - (count - 1) * batch,
        'Setup time': duration(preparation), 'Item work': duration(work), 'Checks between batches': duration(checks)
      };
    }
  },
  {
    id: 'draft-parts-list-changes',
    title: 'Compare two parts lists',
    summary: 'Check a revised drawing against the previous parts list for added codes, removed parts and quantity changes.',
    prompt: 'I changed A-20 from four to six pieces, dropped B-10 and added C-50. Can I see the changes in my new parts list?',
    fields: [
      ['before', 'Previous list, one code | quantity per line', 'textarea', 'A-20 | 4\nB-10 | 1\nD-12 | 8'],
      ['after', 'Revised list, one code | quantity per line', 'textarea', 'A-20 | 6\nC-50 | 2\nD-12 | 8']
    ],
    steps: [
      'Copy one code and its total quantity per line from each revision.',
      'Match exact codes, then separate new parts, missing parts and changes in quantity.',
      'Review each difference against the drawing revision before updating the workshop list.'
    ],
    limit: 'Codes are case-sensitive. A renamed code appears as a removal and an addition. Descriptions and material specifications are outside this check.',
    example: ['Quantity changes', 'A-20 · 4 → 6 (+2)'],
    run({before,after}) {
      const original = partsTable(before), revised = partsTable(after);
      const added = [], removed = [], changed = [];
      let same = 0;
      for (const [part,count] of original) {
        if (!revised.has(part)) removed.push(part + ' × ' + count);
        else if (revised.get(part) === count) same++;
        else {
          const updated = revised.get(part);
          changed.push(part + ' · ' + count + ' → ' + updated + ' (' + (updated > count ? '+' : '') + (updated - count) + ')');
        }
      }
      for (const [part,count] of revised) if (!original.has(part)) added.push(part + ' × ' + count);
      return {
        'Quantity changes': changed.join('\n') || 'None', 'Added': added.join('\n') || 'None',
        'Removed': removed.join('\n') || 'None', 'Unchanged codes': same
      };
    }
  }
];

const one=s=>document.querySelector(s);
const tool=family.find(t=>t.id===one('#quick').dataset.tool),form=one('#quick');
const fieldFor=key=>form.elements.namedItem(key);
const message=one('#notification'),results=one('#results'),before=one('#before-run');
let last=null;
function reset(){
 results.hidden=true; before.hidden=false; message.textContent='';last=null;
 one('#values').replaceChildren();
 one('#sheet-map')?.replaceChildren();
 one('#folded')?.remove();
 one('#copy-output').value='';one('#copy-output').hidden=true;
 one('#result-status').textContent='';
}
function show(data){
 const entries=Object.entries(data);
 const frag=document.createDocumentFragment();
 for(const [label,val] of entries){
  const term=document.createElement('dt'),def=document.createElement('dd');
  term.textContent=label;def.textContent=val;frag.append(term,def);
 }
 one('#values').replaceChildren(frag);last=data; before.hidden=true;results.hidden=false;
 one('#result-title').focus({preventScroll:true});
 if(window.matchMedia('(max-width:850px)').matches||results.getBoundingClientRect().top<0)results.scrollIntoView({block:'start'});
}
function run(){
 reset();
 if(!form.reportValidity())return;
 try{
  const input=Object.fromEntries(new FormData(form));
  const data=evaluate(tool,input);
  if(tool.draw)tool.draw(input,data);
  show(data);
  message.textContent='Ready. Check your result below.';
 }catch(e){message.textContent=e.message;message.focus();}
}
form.oninput=reset;
form.onsubmit=e=>{e.preventDefault();run()};
for(const el of document.querySelectorAll('[data-example]'))el.onclick=()=>{
 for(const [key,value] of Object.entries(sample(tool)))fieldFor(key).value=value;
 run();
};
one('#clear').onclick=()=>{
 form.reset(); reset();
 for(const [key] of tool.fields)fieldFor(key).value='';
 fieldFor(tool.fields[0][0]).focus();
};
function asText(data){return Object.entries(data).map(([key,value])=>key+'\n'+value).join('\n\n')}
one('#copy').onclick=async()=>{
 if(!last)return;
 const snapshot=last,value=asText(last);
 try{
  await navigator.clipboard.writeText(value);
  if(last===snapshot)one('#result-status').textContent='Copied.';
 }catch{
  if(snapshot!==last)return;
  const ta=one('#copy-output');
  ta.hidden=false;ta.value=value;ta.focus();ta.select();
  one('#result-status').textContent='Press Ctrl+C or ⌘C to copy.';
 }
};
function download(data,ext){
 const url=URL.createObjectURL(new Blob([data+'\n'],{type:ext==='json'?'application/json':'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=tool.id+'.'+ext;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
}
one('#save').onclick=()=>{if(last)download(tool.title+'\n\n'+asText(last)+'\n\n'+tool.limit,'txt')};
one('#save-json').onclick=()=>{if(last)download(tool.id==='sheet-to-json'?last.JSON:JSON.stringify(last,null,2),'json')};
one('#print').onclick=()=>window.print();
window.addEventListener('pageshow',e=>{if(e.persisted)reset()});

})();
(() => {
  const strip = document.querySelector('.kit-line');
  const url = document.querySelector('link[rel="canonical"]')?.href;
  if (!strip || !url) return;

  const button = document.createElement('button');
  const note = document.createElement('span');
  button.type = 'button';
  button.id = 'copy-link';
  button.className = 'outline';
  button.textContent = 'Copy tool link';
  note.id = 'link-status';
  note.setAttribute('role', 'status');
  strip.append(button, note);
  button.addEventListener('click', async () => {
    note.replaceChildren();
    try {
      // Only the published address. Never copy file paths, form entries or query strings.
      await navigator.clipboard.writeText(url);
      note.textContent = 'Tool link copied. Your data stays here.';
    } catch {
      const box = document.createElement('input');
      box.setAttribute('aria-label', 'Public tool link');
      box.readOnly = true;
      box.value = url;
      note.append('Choose Copy on your device. ', box);
      box.select();
    }
  });
})();
