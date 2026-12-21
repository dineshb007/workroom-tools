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

const round = (value, digits = 3) => Number(value.toFixed(digits));
const mm = value => round(value, 4) + ' mm';
const area = value => round(value, 5) + ' m²';
const scales = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 200, 250, 500, 1000, 1250, 2000, 2500, 5000, 10000];
const series = (count, map) => Array.from({length: count}, (_, index) => map(index)).join('\n');

function rows(text) {
  const lines = text.split(/\r\n?|\n/).map(line => line.trim());
  if (!lines.length || lines.length > 100 || lines.some(line => !line || line.length > 120)) {
    throw Error('Enter 1 to 100 non-empty lines of up to 120 characters each.');
  }
  return lines;
}

const family = [
  {
    id: 'plan-reference-measure',
    title: 'Measure a resized plan',
    summary: 'Use a known dimension to estimate another distance on the same resized plan or scan.',
    prompt: 'My plan has a 4.2 m wall that measures 70 mm on the print. How long is a line measuring 46 mm on this copy?',
    fields: [
      ['known', 'Written reference length (m)', 'number', 4.2, 0.01, 10000],
      ['reference', 'Reference on this copy (mm)', 'number', 70, 0.1, 5000],
      ['line', 'Other line on this copy (mm)', 'number', 46, 0.1, 5000]
    ],
    steps: [
      'Choose a labelled reference and measure both lines on the same copy along the same axis.',
      'Divide the written length by its measured length and multiply by the second measurement.',
      'Repeat with another labelled dimension to check for distortion.'
    ],
    limit: 'For sketch estimates only. Respect any instruction against scaling and confirm dimensions before relying on them.',
    example: ['Estimated distance', '2.76 m'],
    run({known, reference, line}) {
      const ratio = known * 1000 / reference;
      return {
        'Estimated distance': round(line * ratio / 1000, 7) + ' m',
        'Approximate scale on this copy': '1:' + round(ratio, 6),
        'Each millimetre represents': mm(ratio)
      };
    }
  },
  {
    id: 'plan-sheet-scale',
    title: 'Fit a plan to paper',
    summary: 'Choose the largest listed scale that leaves room for the drawing border and a title strip.',
    prompt: 'I need to show a 22 m by 14 m plan on A3 with a 10 mm border and a 30 mm title strip below it. Which scale fits?',
    fields: [
      ['width', 'Plan width including notes (m)', 'number', 22, 0.1, 10000],
      ['height', 'Plan height including notes (m)', 'number', 14, 0.1, 10000],
      ['paper', 'Sheet size', 'select', 'A3', ['A0', 'A1', 'A2', 'A3', 'A4']],
      ['border', 'Border on every edge (mm)', 'number', 10, 0, 100],
      ['strip', 'Extra title strip below plan (mm)', 'number', 30, 0, 300]
    ],
    steps: [
      'Include the outermost annotations in the width and height of the plan.',
      'Subtract borders and the title strip in each orientation, then test scale ratios from largest drawing to smallest.',
      'Set the view scale and check the plotted size at actual size in print preview.'
    ],
    limit: 'This compares a fixed list of metric scales. Check the printer margins and any project-specific scale requirements.',
    example: ['View scale', '1:75'],
    run({width, height, paper, border, strip}) {
      const [short, long] = {A0:[841,1189], A1:[594,841], A2:[420,594], A3:[297,420], A4:[210,297]}[paper];
      const options = [['Landscape', long, short], ['Portrait', short, long]].map(([name, x, y]) => ({
        name, w:x - 2 * border, h:y - 2 * border - strip
      })).filter(({w,h}) => w > 0 && h > 0);
      if (!options.length) throw Error('Reduce the border or title strip to leave space for a plan.');
      for (const denominator of scales) {
        const w = width * 1000 / denominator;
        const h = height * 1000 / denominator;
        const fit = options.find(box => w <= box.w + 1e-9 && h <= box.h + 1e-9);
        if (fit) return {
          'View scale': '1:' + denominator, 'Sheet': paper + ' · ' + fit.name,
          'Printed plan': mm(w) + ' × ' + mm(h),
          'Available space': mm(fit.w) + ' × ' + mm(fit.h),
          'Unused width and height': mm(fit.w - w) + ' × ' + mm(fit.h - h)
        };
      }
      throw Error('No scale through 1:10000 fits. Choose a larger sheet or divide the plan into views.');
    }
  },
  {
    id: 'plan-scale-bar',
    title: 'Draw a scale bar',
    summary: 'Get the positions and labels for evenly spaced marks along a graphic scale on a presentation drawing.',
    prompt: 'I want a bar showing 5 metres in five equal sections on my 1:50 plan. Where do I place each tick?',
    fields: [
      ['denominator', 'Scale denominator, e.g. 50 for 1:50', 'int', 50, 1, 10000],
      ['length', 'Real distance shown (m)', 'number', 5, 0.1, 10000],
      ['parts', 'Equal sections', 'int', 5, 1, 30]
    ],
    steps: [
      'Read the intended scale of the view and choose the real distance the bar will show.',
      'Convert metres to millimetres, divide by the scale denominator and split the bar into equal parts.',
      'Place every tick from the same zero point and label it with the corresponding real distance.'
    ],
    limit: 'Round only when placing the marks. Keep the graphic scale grouped with its view when resizing the artwork.',
    example: ['Bar on paper', '100 mm'],
    run({denominator, length, parts}) {
      const size = length * 1000 / denominator;
      if (size < parts * 0.1) throw Error('Marks are less than 0.1 mm apart. Increase the distance shown or use fewer sections.');
      return {
        'Bar on paper': mm(size), 'Tick spacing': mm(size / parts),
        'Position from zero → label': series(parts + 1, i => mm(size * i / parts) + ' → ' + round(length * i / parts, 5) + ' m')
      };
    }
  },
  {
    id: 'plan-note-heights',
    title: 'Size drawing notes for print',
    summary: 'Prepare a table of model-space text heights for several views with the same printed lettering size.',
    prompt: 'I draw in millimetres and want 2.5 mm high notes on my 1:20, 1:50 and 1:100 plans. What text heights should I enter?',
    fields: [
      ['printed', 'Printed text height (mm)', 'number', 2.5, 0.1, 100],
      ['unit', 'Model drawing units', 'select', 'Millimetres', ['Millimetres', 'Centimetres', 'Metres']],
      ['list', 'Scale denominators, separated by commas', 'text', '20, 50, 100']
    ],
    steps: [
      'Check the drawing units and list one denominator for each plotted scale.',
      'Multiply the paper height by each denominator and convert from millimetres to the model units.',
      'Apply the matching text height to fixed-size model notes and inspect a print proof.'
    ],
    limit: 'For fixed model-space lettering. Paper-space notes and automatically scaled annotations use different settings.',
    example: ['Text heights', '1:20 → 50 mm\n1:50 → 125 mm\n1:100 → 250 mm'],
    run({printed, unit, list}) {
      const values = list.split(',').map(item => item.trim());
      if (values.length > 25 || values.some(item => !/^[1-9]\d{0,4}$/.test(item) || +item > 10000)) {
        throw Error('Enter up to 25 whole denominators from 1 to 10000, separated by commas.');
      }
      const [factor, label] = {Millimetres:[1,'mm'], Centimetres:[10,'cm'], Metres:[1000,'m']}[unit];
      const unique = [...new Set(values)];
      return {
        'Text heights': unique.map(d => '1:' + d + ' → ' + round(printed * d / factor, 7) + ' ' + label).join('\n'),
        'Distinct scales': unique.length, 'Target on paper': mm(printed)
      };
    }
  },
  {
    id: 'room-area-schedule',
    title: 'Check a room schedule',
    summary: 'Add repeated room types and see how much of a floor area target remains for other spaces.',
    prompt: 'I have 90 m² to allocate. How much remains after three 12.5 m² studios, one 24 m² lounge and two 4 m² stores?',
    fields: [
      ['target', 'Area available to allocate (m²)', 'number', 90, 0.01, 10000000],
      ['list', 'One room type per line, name | count | m² each', 'textarea', 'Studio | 3 | 12.5\nLounge | 1 | 24\nStore | 2 | 4']
    ],
    steps: [
      'Use one area convention throughout and group identical rooms on a single line.',
      'Multiply each room area by its count, add the subtotals and subtract from the target.',
      'Review the remaining space alongside any corridors, walls or shared spaces omitted from the list.'
    ],
    limit: 'The total covers only listed rooms. Any circulation and wall allowances need their own entries or a separate budget.',
    example: ['Unallocated area', '20.5 m²'],
    run({target, list}) {
      let rooms = 0, total = 0;
      const details = rows(list).map((line, i) => {
        const fields = line.split('|').map(item => item.trim());
        const [name, count, size] = fields;
        if (fields.length !== 3 || !name || !/^[1-9]\d{0,3}$/.test(count) ||
            !/^\d{1,6}(?:\.\d{1,3})?$/.test(size) || +size <= 0 || +size > 100000) {
          throw Error('Line ' + (i+1) + ' needs a name, 1–9999 rooms and a positive area up to 100000 m² with up to three decimals, separated by |.');
        }
        const subtotal = +count * Math.round(+size * 1000);
        rooms += +count;
        total += subtotal;
        return name + ' × ' + count + ' → ' + area(subtotal / 1000);
      });
      const remaining = round(target - total / 1000, 5);
      return {
        'Total room area': area(total / 1000),
        [remaining < 0 ? 'Over target by' : 'Unallocated area']: area(Math.abs(remaining)),
        'Rooms': rooms, 'Area by room type': details.join('\n')
      };
    }
  },
  {
    id: 'l-shaped-room',
    title: 'Measure an L-shaped room',
    summary: 'Subtract a corner recess from a rectangle to find the floor area and both short returns of an L-shaped room.',
    prompt: 'The outer rectangle of my room is 6 m by 5 m. A 2 m by 1.5 m corner is missing. What floor area and wall returns should I draw?',
    fields: [
      ['width', 'Full width (m)', 'number', 6, 0.1, 1000],
      ['depth', 'Full depth (m)', 'number', 5, 0.1, 1000],
      ['cutWidth', 'Missing corner width (m)', 'number', 2, 0.01, 1000],
      ['cutDepth', 'Missing corner depth (m)', 'number', 1.5, 0.01, 1000]
    ],
    steps: [
      'Sketch the full enclosing rectangle and mark the rectangular corner outside the room.',
      'Subtract the corner area from the enclosing area and subtract each corner dimension from its matching side.',
      'Compare both remaining side lengths with the survey sketch before adding the area to your schedule.'
    ],
    limit: 'Assumes square corners and a single missing corner. A central recess or diagonal wall needs a different sketch.',
    example: ['Floor area', '27 m²'],
    run({width, depth, cutWidth, cutDepth}) {
      if (cutWidth >= width || cutDepth >= depth) throw Error('The missing corner must be smaller than the full rectangle in both directions.');
      return {
        'Floor area': area(width * depth - cutWidth * cutDepth),
        'Missing corner': area(cutWidth * cutDepth),
        'Remaining width': round(width - cutWidth, 5) + ' m',
        'Remaining depth': round(depth - cutDepth, 5) + ' m',
        'Full wall run including returns': round(2 * (width + depth), 5) + ' m'
      };
    }
  },
  {
    id: 'elevation-opening-area',
    title: 'Deduct openings from an elevation',
    summary: 'Find the area of a wall face left after deducting a list of rectangular windows and doors.',
    prompt: 'I am drawing a 7 m wide, 3 m high wall with two 1.5 m by 1.2 m windows and one 1 m by 2.1 m door. What wall area remains?',
    fields: [
      ['width', 'Wall width (m)', 'number', 7, 0.1, 1000],
      ['height', 'Wall height (m)', 'number', 3, 0.1, 1000],
      ['openings', 'One opening type per line, count | width (m) | height (m)', 'textarea', '2 | 1.5 | 1.2\n1 | 1 | 2.1']
    ],
    steps: [
      'List the visible width and height of each opening type on this elevation.',
      'Multiply width by height and quantity for each line, then subtract the combined area from the wall face.',
      'Check the list against the drawing and record the net surface in the finishes schedule.'
    ],
    limit: 'Check positions for overlap on the drawing. The calculation excludes reveals, recesses and sloping edges.',
    example: ['Net wall face', '15.3 m²'],
    run({width, height, openings}) {
      let count = 0, total = 0;
      const gross = width * height;
      rows(openings).forEach((line, i) => {
        const values = line.split('|').map(v => v.trim());
        if (values.length !== 3 || !/^[1-9]\d{0,3}$/.test(values[0]) ||
            values.slice(1).some(v => !/^\d{1,4}(?:\.\d{1,3})?$/.test(v) || +v <= 0)) {
          throw Error('Line ' + (i+1) + ' needs a count of 1–9999 and two positive metre dimensions with up to three decimals, separated by |.');
        }
        const [quantity,w,h] = values.map(Number);
        if (w > width || h > height) throw Error('An opening on line ' + (i+1) + ' extends beyond the wall dimensions.');
        count += quantity;
        total += quantity * w * h;
      });
      if (total > gross + 1e-9) throw Error('The combined opening area exceeds the wall area. Check the counts and dimensions.');
      return {
        'Net wall face': area(Math.max(0, gross - total)), 'Openings': count,
        'Area deducted': area(total), 'Full wall face': area(gross)
      };
    }
  },
  {
    id: 'wall-frame-positions',
    title: 'Centre frames on a wall',
    summary: 'Space a row of matching frames with a fixed gap and get the centre of each frame from the left edge.',
    prompt: 'I want four 600 mm frames with 120 mm gaps centred on a 4000 mm wall. How far is each centre from the left?',
    fields: [
      ['width', 'Clear wall width (mm)', 'number', 4000, 1, 100000],
      ['frame', 'Outside frame width (mm)', 'number', 600, 1, 10000],
      ['count', 'Number of frames', 'int', 4, 1, 100],
      ['gap', 'Gap between frames (mm)', 'number', 120, 0, 10000]
    ],
    steps: [
      'Measure the usable wall and the outside width of each matching frame.',
      'Add all frame widths and internal gaps, then split the leftover width equally between the two ends.',
      'Draw the centre marks using the left edge as the single reference point.'
    ],
    limit: 'Assumes identical widths and a continuous clear wall. The centres describe the artwork on the elevation only.',
    example: ['Space at each end', '620 mm'],
    run({width, frame, count, gap}) {
      const span = count * frame + (count - 1) * gap;
      if (span > width + 1e-9) throw Error('The row is ' + mm(span - width) + ' too wide. Reduce the count, frame width or gap.');
      const end = (width - span) / 2;
      return {
        'Space at each end': mm(end), 'Row width': mm(span),
        'Centres from left': series(count, i => (i+1) + ' → ' + mm(end + frame / 2 + i * (frame + gap)))
      };
    }
  },
  {
    id: 'furniture-footprint-fit',
    title: 'Try both furniture orientations',
    summary: 'Compare two positions for a rectangular furniture footprint and see how much floor space each leaves along both axes.',
    prompt: 'I have a 1600 by 2300 mm alcove and a 2100 by 900 mm sofa. Does either orientation leave my chosen 50 mm margin on all sides?',
    fields: [
      ['width', 'Available width (mm)', 'number', 1600, 1, 100000],
      ['depth', 'Available depth (mm)', 'number', 2300, 1, 100000],
      ['itemWidth', 'Item width (mm)', 'number', 2100, 1, 100000],
      ['itemDepth', 'Item depth (mm)', 'number', 900, 1, 100000],
      ['margin', 'Space to reserve on each side (mm)', 'number', 50, 0, 50000]
    ],
    steps: [
      'Use the widest and deepest points of the item and a rectangular space free of obstructions.',
      'Reserve the chosen space on all four sides and compare the footprint in both orientations.',
      'Sketch the position with the remaining width and depth marked on the plan.'
    ],
    limit: 'This checks the stationary footprint only. Review opening doors, movement and delivery access separately.',
    example: ['Fitting positions', 'Turned 90°'],
    run({width, depth, itemWidth, itemDepth, margin}) {
      const w = width - 2 * margin, d = depth - 2 * margin;
      if (w <= 0 || d <= 0) throw Error('The chosen margins use the whole space. Reduce the reserved distance.');
      const fits = [];
      function compare(name, x, y) {
        const dx = round(w - x, 5), dy = round(d - y, 5);
        if (dx >= 0 && dy >= 0) fits.push(name);
        const describe = n => mm(Math.abs(n)) + (n < 0 ? ' short' : ' spare');
        return 'Width ' + describe(dx) + ' · depth ' + describe(dy);
      }
      const original = compare('As drawn', itemWidth, itemDepth);
      const turned = compare('Turned 90°', itemDepth, itemWidth);
      return {'Fitting positions': fits.join(' and ') || 'Neither', 'As drawn': original, 'Turned 90°': turned};
    }
  },
  {
    id: 'drawing-sheet-register',
    title: 'Number a drawing register',
    summary: 'Turn a list of sheet titles into a numbered drawing index with a common prefix and revision.',
    prompt: 'I need a drawing index starting at A-007, revision P02, for my site plan, ground floor plan and south elevation.',
    fields: [
      ['prefix', 'Sheet prefix including any separator', 'text', 'A-'],
      ['start', 'First sheet number', 'int', 7, 0, 999999],
      ['digits', 'Minimum digits in number', 'int', 3, 1, 6],
      ['revision', 'Revision code', 'text', 'P02'],
      ['titles', 'One sheet title per line', 'textarea', 'Site plan\nGround floor plan\nSouth elevation']
    ],
    steps: [
      'Arrange the titles in issue order and confirm the first unassigned drawing number.',
      'Number each title in sequence with the selected padding and the same revision code.',
      'Compare the index with your project register before copying it into a sheet list.'
    ],
    limit: 'The sequence assumes no reserved numbers. Confirm the revision and check for existing sheet codes before issue.',
    example: ['Last sheet', 'A-009'],
    run({prefix, start, digits, revision, titles}) {
      if (![prefix, revision].every(v => /^[A-Za-z0-9][A-Za-z0-9._/-]{0,29}$/.test(v))) {
        throw Error('Use codes of up to 30 characters starting with a letter or digit. Dots, hyphens, underscores and slashes are allowed.');
      }
      const names = rows(titles);
      if (start + names.length > 1000000) throw Error('The sheet number would exceed 999999. Choose a lower starting number.');
      const code = index => prefix + String(start + index).padStart(digits, '0');
      return {
        'Drawing index': names.map((title, i) => code(i) + '  ·  ' + title + '  ·  Rev ' + revision).join('\n'),
        'Sheet count': names.length, 'First sheet': code(0), 'Last sheet': code(names.length - 1)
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
