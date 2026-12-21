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

function rows(text, max = 100) {
  const lines = text.split(/\r?\n/).map(line => line.trim());
  if (lines.length > max || lines.some(line => !line)) throw Error('Enter 1 to ' + max + ' lines without gaps.');
  return lines;
}

function count(text, min = 0, max = 10000) {
  if (!/^\d{1,5}$/.test(text) || +text < min || +text > max) {
    throw Error('Use whole counts from ' + min + ' to ' + max + '.');
  }
  return Number(text);
}

function values(text, maxItems, min, max) {
  const list = text.split(',');
  if (list.length > maxItems) throw Error('Use at most ' + maxItems + ' comma-separated counts.');
  return list.map(item => count(item.trim(), min, max));
}

function sheet(text, width) {
  const used = new Set();
  return rows(text).map((line, i) => {
    const [code, ...cells] = line.split(',').map(item => item.trim());
    if (!/^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,39}$/u.test(code) || cells.length !== width) {
      throw Error('Line ' + (i + 1) + ' needs a short label and ' + width + ' counts separated by commas.');
    }
    if (used.has(code.toUpperCase())) throw Error('Use a separate label for each row. Check line ' + (i + 1) + '.');
    used.add(code.toUpperCase());
    return [code, ...cells.map(item => count(item))];
  });
}

function roomCodes(text) {
  const codes = text.toUpperCase().split(',').map(code => code.trim());
  if (codes.length > 250 || codes.some(code => !/^[A-Z0-9][A-Z0-9-]{0,11}$/.test(code))) {
    throw Error('Enter up to 250 room codes separated by commas. Use 1 to 12 letters, digits or hyphens per code.');
  }
  if (new Set(codes).size !== codes.length) throw Error('List each room once per field.');
  return codes;
}

const family = [
  {
    id: 'restaurant-arrival-pacing',
    title: 'Restaurant arrival pacing',
    summary: 'Group reservations into quarter hours and flag the arrival slots that exceed your limit for new diners.',
    prompt: 'I can seat 12 diners per quarter hour. I have 6 at 18:00, 8 at 18:10, 5 at 18:15 and 4 at 18:40. Where is the rush?',
    fields: [
      ['bookings', 'One booking per line, HH:mm, party size', 'textarea', '18:00, 6\n18:10, 8\n18:15, 5\n18:40, 4'],
      ['cap', 'New diners per quarter hour', 'int', 12, 1, 10000]
    ],
    steps: [
      'Use bookings from one date and include the size of each party.',
      'Round each arrival down to the nearest quarter hour. Sum the party sizes and compare each total with the limit.',
      'Review the busiest slots with the host before offering more bookings.'
    ],
    limit: 'These are arrival counts. Check table availability and dining times separately.',
    example: ['Diners above the limit', '2'],
    run({ bookings, cap }) {
      const slots = new Map();
      for (const line of rows(bookings, 300)) {
        const match = /^([01]\d|2[0-3]):([0-5]\d)\s*,\s*(\d+)$/.exec(line);
        if (!match) throw Error('Use a 24-hour time and a party size on each line, such as 18:10, 8.');
        const slot = match[1] + ':' + ['00', '15', '30', '45'][Math.floor(+match[2] / 15)];
        slots.set(slot, (slots.get(slot) || 0) + count(match[3], 1));
      }
      const totals = [...slots.values()];
      return {
        'Slots above the limit': totals.filter(n => n > cap).length,
        'Diners above the limit': totals.reduce((sum, n) => sum + Math.max(n - cap, 0), 0),
        'Peak arrivals in 15 minutes': Math.max(...totals),
        'Slot start and diners': [...slots.keys()].sort().map(time => {
          const n = slots.get(time);
          return time + '  •  ' + n + (n > cap ? '  (over by ' + (n - cap) + ')' : '');
        }).join('\n')
      };
    }
  },
  {
    id: 'dining-table-match',
    title: 'Dining table assignments',
    summary: 'Fit whole parties onto available tables for one sitting and see which parties still need a table.',
    prompt: 'I have tables for 2, 2, 4, 4 and 6. Can I seat parties of 3, 2, 5, 4 and 3 without joining tables?',
    fields: [
      ['seats', 'Table sizes in table order, separated by commas', 'text', '2, 2, 4, 4, 6'],
      ['parties', 'Party sizes in booking order, separated by commas', 'text', '3, 2, 5, 4, 3']
    ],
    steps: [
      'Number tables and parties from one in the order entered.',
      'Take the largest parties first and use the smallest free table that fits each one. Break ties in input order.',
      'Check the proposed pairings and review any unseated parties with the host.'
    ],
    limit: 'This assumes one party per table. Check booking priority, seating preferences and access needs separately.',
    example: ['Parties without a table', '1'],
    run({ seats, parties }) {
      const numbered = text => values(text, 100, 1, 200).map((size, i) => ({ size, id: i + 1 }));
      const tables = numbered(seats).sort((a, b) => a.size - b.size);
      const plan = [], waiting = [];
      let diners = 0;
      for (const { size, id } of numbered(parties).sort((a, b) => b.size - a.size)) {
        const index = tables.findIndex(table => table.size >= size);
        const party = 'Party ' + id + ' (' + size + ')';
        if (index < 0) {
          waiting.push(party);
          continue;
        }
        const [table] = tables.splice(index, 1);
        diners += size;
        plan.push(party + ' → table ' + table.id + ' (' + table.size + ' seats)');
      }
      return {
        'Parties without a table': waiting.length, 'Waiting': waiting.join('\n') || 'None',
        'Diners seated': diners, 'Table plan': plan.join('\n') || 'No parties fit',
        'Unused table numbers': tables.map(t => t.id).join(', ') || 'None'
      };
    }
  },
  {
    id: 'banquet-menu-tally',
    title: 'Banquet menu tally',
    summary: 'Compare three menu choices with the guest count at each table and total the orders for the kitchen.',
    prompt: 'I have 8 guests at table A with 4, 2 and 2 mains and 6 at B with 3, 1 and 1. Add the choices and flag missing orders.',
    fields: [
      ['orders', 'One line per table, table label, guests, main A, main B, main C', 'textarea', 'A, 8, 4, 2, 2\nB, 6, 3, 1, 1']
    ],
    steps: [
      'Use the same three menu choices across tables. Enter zero where a choice has no orders.',
      'Total each choice and compare the sum of orders with guests at each table.',
      'Resolve each mismatch before passing the totals to the kitchen.'
    ],
    limit: 'Assumes one main per guest. Keep special requests in the event record.',
    example: ['Tables to check', 'B  •  1 missing'],
    run({ orders }) {
      const totals = [0, 0, 0, 0], issues = [];
      for (const [table, guests, a, b, c] of sheet(orders, 4)) {
        [guests, a, b, c].forEach((n, i) => { totals[i] += n; });
        const diff = a + b + c - guests;
        if (diff) issues.push(table + '  •  ' + Math.abs(diff) + (diff < 0 ? ' missing' : ' extra'));
      }
      return {
        'Tables to check': issues.join('\n') || 'All tables match', 'Guests': totals[0],
        'Main A': totals[1], 'Main B': totals[2], 'Main C': totals[3]
      };
    }
  },
  {
    id: 'kitchen-prep-batches',
    title: 'Kitchen prep batches',
    summary: 'Turn target portions, counted stock and actual batch yields into a prep list with any surplus shown.',
    prompt: 'I need 55 rolls and 30 tarts. I have 11 rolls and 32 tarts. Batches yield 12 and 8 respectively. What should I prepare?',
    fields: [
      ['items', 'One line per item, name, target portions, on hand, portions per batch', 'textarea', 'Rolls, 55, 11, 12\nTarts, 30, 32, 8']
    ],
    steps: [
      'Count available portions and use the actual yield of one full batch for each item.',
      'Subtract stock from each target, then round any shortfall up to whole batches.',
      'Give the prep list to the kitchen and review any extra portions before starting.'
    ],
    limit: 'Check current stock and expected demand before making a full batch for a small shortfall.',
    example: ['Items needing prep', '1'],
    run({ items }) {
      const todo = [], extra = [];
      for (const [item, target, stock, yieldSize] of sheet(items, 3)) {
        if (!yieldSize) throw Error('Enter a positive batch yield for ' + item + '.');
        const batches = Math.max(0, Math.ceil((target - stock) / yieldSize));
        const made = batches * yieldSize;
        if (batches) todo.push(item + '  •  ' + batches + ' × ' + yieldSize + ' = ' + made + ' portions');
        if (stock + made > target) extra.push(item + '  •  ' + (stock + made - target));
      }
      return {
        'Items needing prep': todo.length, 'Batches and portions': todo.join('\n') || 'All targets met',
        'Surplus portions after prep': extra.join('\n') || 'None'
      };
    }
  },
  {
    id: 'hotel-cleaning-workload',
    title: 'Hotel cleaning workload',
    summary: 'Compare the time needed for departures and stayovers with the team’s available cleaning minutes.',
    prompt: 'I have 18 departures at 30 minutes and 12 stayovers at 15 minutes. Four colleagues have 170 cleaning minutes each. How short are we?',
    fields: [
      ['departures', 'Departure rooms', 'int', 18, 0, 10000],
      ['full', 'Minutes per departure', 'int', 30, 1, 600],
      ['stays', 'Stayovers needing service', 'int', 12, 0, 10000],
      ['refresh', 'Minutes per stayover', 'int', 15, 1, 600],
      ['team', 'People available', 'int', 4, 0, 1000],
      ['minutes', 'Net cleaning minutes per person', 'int', 170, 1, 1440]
    ],
    steps: [
      'Exclude rooms that need no service. Deduct breaks and other duties from each person’s time.',
      'Multiply each room count by its cleaning time. Compare their sum with the team’s combined minutes.',
      'Check which rooms are due first and adjust the plan if minutes are short.'
    ],
    limit: 'Combined minutes cannot predict individual room readiness. Departure times and room access can change.',
    example: ['Minutes short', '40'],
    run({ departures, full, stays, refresh, team, minutes }) {
      const need = departures * full + stays * refresh, available = team * minutes;
      return {
        'Minutes short': Math.max(0, need - available), 'Spare minutes': Math.max(0, available - need),
        'Departure minutes': departures * full, 'Stayover minutes': stays * refresh,
        'Total minutes needed': need, 'Team minutes available': available
      };
    }
  },
  {
    id: 'hotel-block-pickup',
    title: 'Group room block review',
    summary: 'Check a group’s booked rooms against the nightly allocation and find both unused and excess room nights.',
    prompt: 'I held 10, 15 and 12 rooms from 4 June 2027. The group booked 8, 16 and 9. Which nights need attention?',
    fields: [
      ['first', 'First night', 'date', '2027-06-04'],
      ['held', 'Rooms allocated each night, separated by commas', 'text', '10, 15, 12'],
      ['booked', 'Rooms booked each night, separated by commas', 'text', '8, 16, 9']
    ],
    steps: [
      'List consecutive nights in the same order in both fields, including zero counts.',
      'Subtract bookings from the allocation for each night. Count unused rooms and excess bookings separately.',
      'Check the nightly differences against current reservations before amending the block.'
    ],
    limit: 'Use one room type per calculation. A free room on another night cannot cover a shortfall.',
    example: ['Unused room nights', '5'],
    run({ first, held, booked }) {
      const blocks = values(held, 60, 0, 10000), used = values(booked, 60, 0, 10000);
      if (blocks.length !== used.length) throw Error('Enter the same number of nights for allocations and bookings.');
      let free = 0, over = 0;
      const report = blocks.map((n, i) => {
        const day = new Date(Date.parse(first + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
        if (day > '2199-12-31') throw Error('Keep all nights within 1900 to 2199.');
        const diff = n - used[i];
        free += Math.max(0, diff);
        over += Math.max(0, -diff);
        return day + '  •  ' + (diff < 0 ? -diff + ' over' : diff + ' unused');
      });
      return {
        'Unused room nights': free, 'Room nights above allocation': over,
        'Booked room nights': used.reduce((a, b) => a + b, 0), 'By night': report.join('\n')
      };
    }
  },
  {
    id: 'hotel-linen-return',
    title: 'Laundry return check',
    summary: 'Reconcile a linen collection with items returned and those the laundry still holds, by linen type.',
    prompt: 'I sent 80 towels and 50 sheets. We received 70 towels and 51 sheets, with six towels still at the laundry. What needs checking?',
    fields: [
      ['linen', 'One line per type, item, sent, returned, still held', 'textarea', 'Towels, 80, 70, 6\nSheets, 50, 51, 0']
    ],
    steps: [
      'Match one collection slip with the return and hold records. Count pieces throughout.',
      'Add returned and held pieces for each line and compare with pieces sent.',
      'Take short and excess counts back to the laundry separately.'
    ],
    limit: 'Separate collections and pooled linen can distort the count. Check the slip before treating anything as lost.',
    example: ['Unaccounted pieces', '4'],
    run({ linen }) {
      let short = 0, over = 0, held = 0;
      const issues = [];
      for (const [item, sent, back, pending] of sheet(linen, 3)) {
        const gap = sent - back - pending;
        held += pending;
        short += Math.max(0, gap);
        over += Math.max(0, -gap);
        if (gap) issues.push(item + '  •  ' + Math.abs(gap) + (gap > 0 ? ' short' : ' extra'));
      }
      return {
        'Unaccounted pieces': short, 'Excess pieces': over, 'Still at the laundry': held,
        'Count differences': issues.join('\n') || 'All counts match'
      };
    }
  },
  {
    id: 'hotel-found-item-notice',
    title: 'Found item notice',
    summary: 'Draft a short guest notice and a separate desk prompt while keeping identifying details out of public view.',
    prompt: 'I need a notice for an item found in the lounge on 8 March 2027. Guests should ask at reception. Leave the description out.',
    fields: [
      ['area', 'General location', 'select', 'Lounge', ['Lounge', 'Lobby', 'Restaurant', 'Conference area', 'Garden']],
      ['day', 'Date found', 'date', '2027-03-08'],
      ['desk', 'Enquiry point', 'select', 'Reception', ['Reception', 'Concierge desk', 'Guest services desk']]
    ],
    steps: [
      'Select only the general area, date and desk handling enquiries.',
      'Keep the item description and exact location off the notice. Keep the desk prompt separate.',
      'Check that the enquiry point is staffed before displaying the guest wording.'
    ],
    limit: 'Follow the property’s lost item process. The notice cannot establish ownership.',
    example: ['Enquiry point', 'Reception'],
    run({ area, day, desk }) {
      const [y, m, d] = day.split('-');
      const month = 'January February March April May June July August September October November December'.split(' ')[+m - 1];
      return {
        'Guest notice': 'Did you leave something in the ' + area.toLowerCase() + '? We found an item on ' + (+d) + ' ' + month + ' ' + y + '. Please ask at ' + (desk === 'Reception' ? 'reception' : 'the ' + desk.toLowerCase()) + ' and describe what you lost.',
        'Enquiry point': desk,
        'For desk staff only': 'Ask the guest to describe the item and where they left it. Compare their description with the private record before arranging collection.'
      };
    }
  },
  {
    id: 'restaurant-menu-update',
    title: 'Menu availability notice',
    summary: 'Prepare consistent wording for diners and waiting staff when a dish runs out during service.',
    prompt: 'I have sold out of the pear tart at dinner. The apple crumble is available instead. Give me a guest notice and a note for the team.',
    fields: [
      ['service', 'Service', 'select', 'Dinner', ['Breakfast', 'Lunch', 'Afternoon tea', 'Dinner']],
      ['dish', 'Unavailable dish', 'text', 'Pear tart'],
      ['alternative', 'Available alternative', 'text', 'Apple crumble']
    ],
    steps: [
      'Confirm the two menu names and the service affected.',
      'Name the unavailable dish, offer the alternative and leave the choice with the diner.',
      'Brief the team, check open orders and remove the notice when the service ends.'
    ],
    limit: 'Confirm the alternative with the kitchen. Do not assume it meets a guest’s dietary needs.',
    example: ['Service', 'Dinner'],
    run({ service, dish, alternative }) {
      const key = s => s.normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();
      if (key(dish) === key(alternative)) throw Error('Choose a different dish as the alternative.');
      if (dish.length > 80 || alternative.length > 80) throw Error('Use menu names of 80 characters or fewer.');
      return {
        'Guest notice': dish + ' has sold out for ' + service.toLowerCase() + '. We can offer ' + alternative + ' instead. Please ask your server if you would like to change your order.',
        'Staff note': 'Mark “' + dish + '” as sold out for ' + service.toLowerCase() + '. Check existing orders with the kitchen. Confirm the guest’s choice before replacing any dish.',
        'Service': service
      };
    }
  },
  {
    id: 'hotel-room-status-check',
    title: 'Arrival room status check',
    summary: 'Compare arrival rooms with cleaning and inspection lists to find missing checks and conflicting entries.',
    prompt: 'I have arrivals in 101, 102, 103 and 104. Rooms 101, 102 and 105 are clean. I have inspections for 101 and 104. What needs a check?',
    fields: [
      ['due', 'Arrival room codes, separated by commas', 'text', '101, 102, 103, 104'],
      ['clean', 'All clean rooms including inspected rooms, or a dash for none', 'text', '101, 102, 105'],
      ['checked', 'Inspected rooms, or a dash for none', 'text', '101, 104']
    ],
    steps: [
      'Take all lists at the same time. Use room codes only and include inspected rooms in the clean list.',
      'Check each arrival for both marks. Flag rooms marked as inspected without a clean entry separately.',
      'Resolve conflicts with housekeeping before updating the front desk record.'
    ],
    limit: 'Use only where both marks are required. Matching entries do not confirm that a room is vacant or ready for release.',
    example: ['Missing inspection only', '102'],
    run({ due, clean, checked }) {
      const arrivals = roomCodes(due);
      const tidy = new Set(clean === '-' ? [] : roomCodes(clean));
      const inspected = new Set(checked === '-' ? [] : roomCodes(checked));
      const group = fn => arrivals.filter(fn).join(', ') || 'None';
      return {
        'Missing both marks': group(c => !tidy.has(c) && !inspected.has(c)),
        'Missing inspection only': group(c => tidy.has(c) && !inspected.has(c)),
        'Inspected without a clean mark': group(c => !tidy.has(c) && inspected.has(c)),
        'Both marks present': group(c => tidy.has(c) && inspected.has(c))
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
