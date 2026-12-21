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
const series = (count, map) => Array.from({length: count}, (_, index) => map(index)).join('\n');
const pointsPerMm = 72 / 25.4;

function artworkLines(value, max) {
  const entries = value.split(/\r\n?|\n/).map(line => line.trim());
  if (entries.length > max || entries.some(name => !name || name.length > 140 || /[\\/\u0000-\u001f]/.test(name))) {
    throw Error('Enter 1 to ' + max + ' plain names of up to 140 characters, one on each line, without folders.');
  }
  return entries;
}

const family = [
  {
    id: 'booklet-page-pairs',
    title: 'Pair folded booklet pages',
    summary: 'See which pages sit together on both sides of each folded sheet, including any blanks needed before the back cover.',
    prompt: 'I have a left-bound 14-page booklet including covers. I want any blanks before the back cover. Which pages go on each sheet?',
    fields: [
      ['pages', 'Pages including covers', 'int', 14, 2, 200],
      ['binding', 'Spine edge when closed', 'select', 'Left', ['Left', 'Right']],
      ['padding', 'Where to place extra blank pages', 'select', 'Before back cover', ['Before back cover', 'After last page']]
    ],
    steps: [
      'Count single pages in reading order, including both covers and any existing blank pages.',
      'Round the count up to a multiple of four and pair outer pages first, moving towards the middle.',
      'Read each face left to right. Fold a numbered proof and check front, centre and back before printing copies.'
    ],
    limit: 'For one nested saddle-stitched booklet. Check the printer’s duplex flip setting and avoid a second booklet rearrangement.',
    example: ['Blank pages to add', '2'],
    run({pages,binding,padding}) {
      const total = Math.ceil(pages / 4) * 4;
      const slots = Array.from({length:pages}, (_,i) => String(i+1));
      slots.splice(padding === 'Before back cover' ? pages-1 : pages, 0, ...Array(total-pages).fill('blank'));
      const pair = (a,b) => (binding === 'Left' ? [slots[a],slots[b]] : [slots[b],slots[a]]).join(' | ');
      return {
        'Sheets per copy': total / 4, 'Blank pages to add': total - pages, 'Total page positions': total,
        'Sheet order from outside in': series(total / 4, i => {
          const low = 2 * i, high = total - 1 - low;
          return 'Sheet ' + (i+1) + ' · front ' + pair(high,low) + ' · back ' + pair(low+1,high-1);
        })
      };
    }
  },
  {
    id: 'layout-column-guides',
    title: 'Set page column guides',
    summary: 'Calculate equal-width columns, guide positions and multi-column text widths after allowing for margins and gutters.',
    prompt: 'I have a 210 mm page with 18 mm on the left, 16 mm on the right and three columns separated by 4 mm. Where do my guides go?',
    fields: [
      ['width', 'Page width (mm)', 'number', 210, 1, 5000],
      ['left', 'Left margin (mm)', 'number', 18, 0, 2500],
      ['right', 'Right margin (mm)', 'number', 16, 0, 2500],
      ['columns', 'Column count', 'int', 3, 1, 24],
      ['gutter', 'Space between columns (mm)', 'number', 4, 0, 1000]
    ],
    steps: [
      'Use the finished page width and specify the left and right margins for this page.',
      'Subtract the margins and one gutter per gap, then divide the remaining width by the column count.',
      'Position each guide from the left page edge. Use the span widths for headings that cross several columns.'
    ],
    limit: 'For a single page with equal columns. Mirror the margins separately for the opposite page of a facing spread.',
    example: ['Column width', '56 mm'],
    run({width,left,right,columns,gutter}) {
      const column = (width - left - right - (columns-1)*gutter) / columns;
      if (column < 0.01 - 1e-10) throw Error('Reduce the margins or gutters to leave at least 0.01 mm per column.');
      return {
        'Column width': mm(column), 'Full text width': mm(width-left-right),
        'Column edges from left': series(columns, i => {
          const x = left + i * (column + gutter);
          return (i+1) + ' · ' + mm(x) + ' to ' + mm(x+column);
        }),
        'Widths including internal gutters': series(columns, i => (i+1) + ' wide → ' + mm((i+1)*column+i*gutter))
      };
    }
  },
  {
    id: 'layout-baseline-grid',
    title: 'Count text baselines',
    summary: 'Find how many equally spaced baselines fit a text frame and how much space remains below the last line.',
    prompt: 'My text frame is 150 mm tall and my first baseline sits 10 pt from the top. With 12 pt leading, how many lines fit above a 4 pt bottom reserve?',
    fields: [
      ['height', 'Text frame height (mm)', 'number', 150, 1, 5000],
      ['first', 'First baseline from top (pt)', 'number', 10, 0, 2000],
      ['leading', 'Baseline interval (pt)', 'number', 12, 0.1, 2000],
      ['bottom', 'Space to reserve below last baseline (pt)', 'number', 4, 0, 2000]
    ],
    steps: [
      'Measure the frame and choose the first baseline offset, line spacing and lower reserve in points.',
      'Convert the frame height to points, subtract both offsets, count whole intervals and add the first line.',
      'Set the grid increment to the chosen leading and check the last line with the actual typeface.'
    ],
    limit: 'Counts baseline positions at 72 points per inch. Font extents, paragraph spacing and text wrapping can reduce usable lines.',
    example: ['Baseline positions', '35'],
    run({height,first,leading,bottom}) {
      const points = height * pointsPerMm;
      const free = points - first - bottom;
      if (free < -1e-9) throw Error('The first baseline and lower reserve exceed the frame height.');
      const intervals = Math.floor(Math.max(0, free) / leading + 1e-10);
      const last = first + intervals * leading;
      return {
        'Baseline positions': intervals + 1, 'Grid spacing': mm(leading / pointsPerMm),
        'Last baseline from top': mm(last / pointsPerMm), 'Space below last baseline': round(points-last, 4) + ' pt',
        'Unused beyond reserve': round(Math.max(0, points-last-bottom), 4) + ' pt'
      };
    }
  },
  {
    id: 'print-label-grid',
    title: 'Fit labels on a sheet',
    summary: 'Compare upright and rotated rectangular labels on a usable sheet and count sheets needed for the whole run.',
    prompt: 'I need 215 labels of 65 by 35 mm. My printable sheet area is 190 by 277 mm and I need 3 mm gaps. Which uniform layout uses fewer sheets?',
    fields: [
      ['width', 'Usable sheet width (mm)', 'number', 190, 1, 5000],
      ['height', 'Usable sheet height (mm)', 'number', 277, 1, 5000],
      ['labelWidth', 'Label width including allowances (mm)', 'number', 65, 0.1, 5000],
      ['labelHeight', 'Label height including allowances (mm)', 'number', 35, 0.1, 5000],
      ['gap', 'Space between labels (mm)', 'number', 3, 0, 500],
      ['quantity', 'Labels required', 'int', 215, 1, 10000000]
    ],
    steps: [
      'Remove non-printable edges from the sheet size and include all required allowances in the label footprint.',
      'Count whole rows and columns with gaps only between labels. Repeat after turning every label by 90°.',
      'Use the higher count for the sheet estimate and proof one row against the cutting template.'
    ],
    limit: 'Compares two uniform grids. Mixed rotations, crop marks outside the usable area and spare sheets are excluded.',
    example: ['Labels per sheet', '20'],
    run({width,height,labelWidth,labelHeight,gap,quantity}) {
      function fit(w,h) {
        const cols = Math.floor((width+gap) / (w+gap) + 1e-10);
        const rows = Math.floor((height+gap) / (h+gap) + 1e-10);
        return {total:cols*rows, layout:cols + ' across × ' + rows + ' down'};
      }
      const a = fit(labelWidth,labelHeight), b = fit(labelHeight,labelWidth);
      const total = Math.max(a.total,b.total);
      if (!total) throw Error('A label must fit inside the usable sheet in at least one orientation.');
      const sheets = Math.ceil(quantity / total);
      return {
        'Labels per sheet': total, 'Sheets needed': sheets, 'Higher capacity': a.total === b.total ? 'Same count either way' : a.total > b.total ? 'Upright' : 'Turned 90°',
        'Upright': a.layout, 'Turned 90°': b.layout, 'Unused places on last sheet': sheets * total - quantity
      };
    }
  },
  {
    id: 'print-paper-mass',
    title: 'Estimate paper stack weight',
    summary: 'Use sheet dimensions and paper weight in gsm to estimate the mass of one sheet, one copy and the full print run.',
    prompt: 'I am preparing 250 packs of eight A4 sheets on 120 gsm stock. What does the paper weigh before packing?',
    fields: [
      ['width', 'Physical sheet width (mm)', 'number', 210, 1, 5000],
      ['height', 'Physical sheet height (mm)', 'number', 297, 1, 5000],
      ['gsm', 'Paper weight (g/m²)', 'number', 120, 1, 3000],
      ['sheets', 'Physical sheets per copy', 'int', 8, 1, 10000],
      ['copies', 'Copies', 'int', 250, 1, 1000000]
    ],
    steps: [
      'Count physical sheets once even when both sides are printed. Use one stock weight per calculation.',
      'Convert the sheet area to square metres and multiply by gsm, sheets per copy and copies.',
      'Use the paper total as a starting point and weigh a finished sample for a packed estimate.'
    ],
    limit: 'This covers paper alone. Add covers of other weights, binding, ink, packaging and inserts separately.',
    example: ['Full run', '14.9688 kg'],
    run({width,height,gsm,sheets,copies}) {
      const weight = width * height * gsm / 1000000;
      return {
        'Full run': round(weight * sheets * copies / 1000, 9) + ' kg',
        'One copy': round(weight * sheets, 6) + ' g', 'One sheet': round(weight, 6) + ' g',
        'Physical sheets': sheets * copies
      };
    }
  },
  {
    id: 'print-roll-fold',
    title: 'Set roll fold guides',
    summary: 'Lay out a three-panel leaflet with a narrower tuck-in flap and get mirrored fold guides for the reverse.',
    prompt: 'My leaflet is 297 mm wide when open. I want the left flap on the outside artwork to be 3 mm narrower than either main panel. Where do the folds go?',
    fields: [
      ['width', 'Flat trimmed width (mm)', 'number', 297, 1, 5000],
      ['reduction', 'How much narrower is the flap (mm)', 'number', 3, 0, 500],
      ['side', 'Flap on outside artwork', 'select', 'Left', ['Left', 'Right']]
    ],
    steps: [
      'Confirm the flap position and the difference between the flap width and a main panel with the printer.',
      'Add that difference to the flat width, divide by three, then subtract the difference from one panel.',
      'Read the two guide positions from each face’s left edge and fold a marked dummy to check the orientation.'
    ],
    limit: 'Assumes equal main panels and a horizontally mirrored inside face. Follow the supplied folding template when it differs.',
    example: ['Outside guides from left', '97 mm and 197 mm'],
    run({width,reduction,side}) {
      const main = (width + reduction) / 3;
      const flap = main - reduction;
      if (flap <= 0) throw Error('Choose a flap reduction smaller than half the flat width.');
      const guides = left => mm(left ? flap : main) + ' and ' + mm(left ? flap + main : 2 * main);
      return {
        'Main panel width': mm(main), 'Tuck-in flap width': mm(flap),
        'Outside guides from left': guides(side === 'Left'), 'Inside guides from left': guides(side === 'Right')
      };
    }
  },
  {
    id: 'print-cover-spine',
    title: 'Place paperback spine guides',
    summary: 'Build a flat paperback cover from the trimmed page size and a printer-supplied spine width.',
    prompt: 'I have a 148 by 210 mm paperback and my printer supplied a 12.4 mm spine. What cover size and spine centre should I use for a left-bound book?',
    fields: [
      ['width', 'Single cover width (mm)', 'number', 148, 1, 2000],
      ['height', 'Trimmed height (mm)', 'number', 210, 1, 2000],
      ['spine', 'Confirmed spine width (mm)', 'number', 12.4, 0.01, 500],
      ['binding', 'Spine edge when closed', 'select', 'Left', ['Left', 'Right']]
    ],
    steps: [
      'Use the final single page trim and the printer’s confirmed spine width for this stock and page count.',
      'Add the spine between two equal cover panels and locate its midpoint from the left trim edge.',
      'Place the outside cover guides and compare them with the printer’s template before export.'
    ],
    limit: 'For a paperback without flaps. The dimensions stop at trim and exclude extra artwork beyond it, hinges and turn-ins.',
    example: ['Spine centre from left', '154.2 mm'],
    run({width,height,spine,binding}) {
      return {
        'Flat trimmed cover': mm(2 * width + spine) + ' × ' + mm(height),
        'Spine edges from left': mm(width) + ' and ' + mm(width + spine),
        'Spine centre from left': mm(width + spine / 2),
        'Outside artwork from left': binding === 'Left' ? 'Back · spine · front' : 'Front · spine · back'
      };
    }
  },
  {
    id: 'design-type-scale',
    title: 'Build a type scale',
    summary: 'Prepare a list of smaller and larger text sizes from a base point size and a chosen ratio.',
    prompt: 'I use 12 pt body text and a ratio of 1.25. What sizes are two steps below it and three steps above it, rounded to half points?',
    fields: [
      ['base', 'Base size (pt)', 'number', 12, 1, 500],
      ['ratio', 'Size multiplier per step', 'number', 1.25, 1.01, 2],
      ['below', 'Steps below base', 'int', 2, 0, 8],
      ['above', 'Steps above base', 'int', 3, 0, 8],
      ['precision', 'Round each size to', 'select', '0.5 pt', ['0.1 pt', '0.25 pt', '0.5 pt', '1 pt']]
    ],
    steps: [
      'Choose the text size used most often, then the ratio and number of steps in either direction.',
      'Multiply or divide the unrounded base by the ratio for each step. Round only the final sizes.',
      'Apply the scale to a sample page and check that adjacent styles remain distinguishable.'
    ],
    limit: 'A numerical scale cannot predict perceived size across typefaces. Test the actual fonts at the intended reading size.',
    example: ['Largest rounded size', '23.5 pt'],
    run({base,ratio,below,above,precision}) {
      if (!below && !above) throw Error('Choose at least one step above or below the base.');
      const increment = parseFloat(precision);
      const sizes = Array.from({length:below+above+1}, (_,i) => {
        const raw = base * ratio ** (i-below) / increment;
        return round(Math.round(raw + Number.EPSILON * raw) * increment, 2);
      });
      if (sizes[0] === 0) throw Error('The smallest size rounds to zero. Use fewer lower steps or a finer increment.');
      return {
        'Rounded sizes': sizes.map((size,i) => {
          const n = i - below;
          return (n === 0 ? 'Base' : 'Step ' + (n > 0 ? '+' : '') + n) + ' → ' + size + ' pt';
        }).join('\n'),
        'Smallest rounded size': sizes[0] + ' pt', 'Largest rounded size': sizes.at(-1) + ' pt',
        'Distinct sizes': new Set(sizes).size
      };
    }
  },
  {
    id: 'design-tint-swatches',
    title: 'Make colour tint swatches',
    summary: 'Mix a brand colour towards white or black in equal RGB steps and copy the resulting hex and RGB values.',
    prompt: 'I want four lighter variations of my navy #204060 ending at white. Can I have the hex and RGB codes for the original and each tint?',
    fields: [
      ['colour', 'Six-digit hex colour, e.g. #204060', 'text', '#204060'],
      ['towards', 'Mix towards', 'select', 'White', ['White', 'Black']],
      ['steps', 'Steps including the final colour', 'int', 4, 1, 20]
    ],
    steps: [
      'Copy the six-digit RGB hex code and choose white for tints or black for shades.',
      'Move each RGB channel an equal fraction towards the chosen endpoint and round to whole channel values.',
      'Copy the swatch codes into the design file and check the colours alongside the original.'
    ],
    limit: 'These are numerical RGB mixes. They do not simulate spot-ink tints, a print profile or equal changes in perceived lightness.',
    example: ['First new swatch', '#587088'],
    run({colour,towards,steps}) {
      if (!/^#?[\da-f]{6}$/i.test(colour)) throw Error('Enter exactly six hexadecimal digits with an optional leading #.');
      const rgb = colour.replace(/^#/, '').match(/../g).map(pair => parseInt(pair,16));
      const target = towards === 'White' ? 255 : 0;
      if (rgb.every(channel => channel === target)) throw Error('The starting colour already matches the chosen endpoint. Select the other direction.');
      const swatches = Array.from({length:steps+1}, (_,i) => {
        const channels = rgb.map(v => Math.round((v*(steps-i) + target*i) / steps));
        const hex = '#' + channels.map(v => v.toString(16).padStart(2,'0')).join('').toUpperCase();
        return {hex, text:round(100*i/steps,2) + '% ' + towards.toLowerCase() + ' · ' + hex + ' · RGB ' + channels.join(', ')};
      });
      return {
        'Swatch list': swatches.map(item => item.text).join('\n'),
        'First new swatch': swatches[1].hex, 'Distinct colours': new Set(swatches.map(item => item.hex)).size
      };
    }
  },
  {
    id: 'design-artwork-delivery',
    title: 'Check artwork export sets',
    summary: 'Compare required artwork names and file formats with a pasted folder listing to find missing exports.',
    prompt: 'I need Harbour-dark and Harbour-light in PDF, SVG and PNG. I have all three dark files and only the light PDF. Which files still need exporting?',
    fields: [
      ['names', 'Expected base names without extensions, one per line', 'textarea', 'Harbour-dark\nHarbour-light'],
      ['formats', 'Required extensions, separated by commas', 'text', 'pdf, svg, png'],
      ['files', 'Actual filenames including extensions, one per line', 'textarea', 'Harbour-dark.pdf\nHarbour-dark.svg\nHarbour-dark.png\nHarbour-light.pdf']
    ],
    steps: [
      'List the agreed artwork variants without file extensions and give the formats required for every variant.',
      'Pair each base name with each extension and compare the expected names with the pasted list, ignoring letter case.',
      'Export any missing combinations and inspect the actual files before handover.'
    ],
    limit: 'Only filenames are checked. Open the files to confirm artwork, dimensions, colour settings and editability.',
    example: ['Missing exports', 'Harbour-light.svg\nHarbour-light.png'],
    run({names,formats,files}) {
      const variants = artworkLines(names, 40);
      const suffixes = formats.split(',').map(value => value.trim().toLowerCase().replace(/^\./,''));
      if (suffixes.length > 10 || suffixes.some(v => !/^[a-z0-9]{1,10}$/.test(v))) {
        throw Error('Enter up to ten extensions separated by commas, with up to ten letters or digits each.');
      }
      const actual = artworkLines(files, 500);
      if (actual.some(v => !/^.+\.[a-z0-9]{1,10}$/i.test(v))) throw Error('Each actual filename needs a base name and file extension.');
      if (variants.some(v => v.length > 120 || v.endsWith('.'))) throw Error('Keep each base name to 120 characters without a trailing dot.');
      const expected = new Map();
      for (const name of variants) for (const ext of suffixes) {
        const file = name + '.' + ext;
        if (expected.has(file.toLowerCase())) throw Error('Remove repeated base names or file extensions.');
        expected.set(file.toLowerCase(),file);
      }
      const found = new Set(actual.map(file => file.toLowerCase()));
      const missing = [...expected].filter(([key]) => !found.has(key)).map(([,value]) => value);
      return {
        'Missing exports': missing.join('\n') || 'None', 'Expected files': expected.size,
        'Matching files': expected.size - missing.length, 'Other distinct names': [...found].filter(name => !expected.has(name)).length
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
  show(evaluate(tool,Object.fromEntries(new FormData(form))));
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
