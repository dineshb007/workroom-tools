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

// These forms accept aggregate counts, clock times and fixed choices only.
function counts(text, max = 48, bound = 10000) {
  const parts = text.split(',').map(item => item.trim());
  if (parts.length > max || parts.some(item => !/^\d{1,5}$/.test(item) || +item > bound)) {
    throw Error('Enter up to ' + max + ' anonymous whole counts from 0 to ' + bound + ', separated by commas.');
  }
  return parts.map(Number);
}

function minutes(time) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function clock(n) {
  if (n > 1440) throw Error('Use one day at a time. The last interval must end by midnight.');
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
}

function rate(n, total) {
  return total ? (100 * n / total).toFixed(1) + '%' : 'No cases';
}

const family = [
  {
    id: 'clinic-attendance-records',
    title: 'Clinic attendance record check',
    summary: 'Find past appointments that still need a final status and calculate attendance among known outcomes.',
    prompt: 'I have 100 past bookings with 72 attended, eight missed and 15 cancelled. How many still need a status?',
    fields: [
      ['total', 'Past bookings including cancellations', 'int', 100, 1, 1000000],
      ['attended', 'Attended', 'int', 72, 0, 1000000],
      ['missed', 'Did not attend', 'int', 8, 0, 1000000],
      ['cancelled', 'Cancelled', 'int', 15, 0, 1000000]
    ],
    steps: [
      'Use anonymous totals for one completed period and count each booking once.',
      'Subtract the three recorded outcomes from all bookings. Divide attended by attended plus missed for the percentage.',
      'Check unresolved statuses in the booking system before publishing the figures.'
    ],
    limit: 'Cancelled and unresolved bookings are excluded from the attendance rate. Never infer a missed visit from a blank status.',
    example: ['Statuses to check', '5'],
    run({ total, attended, missed, cancelled }) {
      const known = attended + missed;
      if (known + cancelled > total) throw Error('Recorded outcomes exceed past bookings. Check for double counting.');
      return {
        'Statuses to check': total - known - cancelled, 'Attendance among known visits': rate(attended, known),
        'Bookings used for the rate': known, 'Cancellations excluded': cancelled
      };
    }
  },
  {
    id: 'clinic-call-comparison',
    title: 'Reception call comparison',
    summary: 'Compare the share of calls abandoned in two periods, even when different numbers of calls entered the queue.',
    prompt: 'I saw 20 abandoned calls out of 200 last week and 24 out of 300 this week. Did the proportion rise or fall?',
    fields: [
      ['first', 'Earlier period, calls entering the queue', 'int', 200, 1, 1000000],
      ['firstLost', 'Earlier period, calls abandoned', 'int', 20, 0, 1000000],
      ['second', 'Later period, calls entering the queue', 'int', 300, 1, 1000000],
      ['secondLost', 'Later period, calls abandoned', 'int', 24, 0, 1000000]
    ],
    steps: [
      'Use anonymous call counts from the same queue and apply the same abandonment definition in both periods.',
      'Divide abandoned calls by calls entering each queue. Subtract the earlier percentage from the later one.',
      'Review the change in share alongside the change in volume before altering reception cover.'
    ],
    limit: 'Repeat attempts count as calls. A call count cannot tell you how many people tried to reach reception.',
    example: ['Change in percentage points', '-2.00'],
    run({ first, firstLost, second, secondLost }) {
      if (firstLost > first || secondLost > second) throw Error('Abandoned calls cannot exceed queue entries in either period.');
      const diff = 100 * (secondLost * first - firstLost * second) / (first * second);
      return {
        'Change in percentage points': diff.toFixed(2), 'Earlier abandonment rate': rate(firstLost, first),
        'Later abandonment rate': rate(secondLost, second), 'Change in abandoned calls': secondLost - firstLost,
        'Change in queue entries': second - first
      };
    }
  },
  {
    id: 'clinic-refilled-slots',
    title: 'Cancelled slot recovery',
    summary: 'Count vacancies filled by the waiting list or other routes and separate slots that could never reopen.',
    prompt: 'I have 30 cancelled slots. Five could not reopen, 12 were filled from the waiting list and eight by other bookings. How many stayed empty?',
    fields: [
      ['cancelled', 'Distinct cancelled slots', 'int', 30, 1, 1000000],
      ['closed', 'Slots that could not reopen', 'int', 5, 0, 1000000],
      ['waiting', 'Refilled from the waiting list', 'int', 12, 0, 1000000],
      ['other', 'Refilled through other routes', 'int', 8, 0, 1000000]
    ],
    steps: [
      'Use aggregate slot counts after the session. Count each slot once even if bookings changed repeatedly.',
      'Remove slots that could not reopen, then subtract confirmed replacements from the remaining slots.',
      'Compare unused vacancies with the way openings were communicated.'
    ],
    limit: 'A replacement booking does not establish attendance. This review does not decide who receives a slot.',
    example: ['Reopened but unfilled', '5'],
    run({ cancelled, closed, waiting, other }) {
      const reopened = cancelled - closed, filled = waiting + other;
      if (filled > reopened) throw Error('Closed and refilled slots together exceed cancellations. Count each slot once.');
      return {
        'Reopened but unfilled': reopened - filled, 'Reopened slots': reopened, 'Refilled slots': filled,
        'Share of reopened slots refilled': rate(filled, reopened),
        'Waiting list share of replacements': rate(waiting, filled)
      };
    }
  },
  {
    id: 'clinic-office-backlog',
    title: 'Clerical backlog estimate',
    summary: 'Estimate when the reception team can clear routine paperwork while new admin tasks continue to arrive.',
    prompt: 'I have 84 routine office tasks waiting and 15 more per working day. We have 150 minutes a day and each task takes five minutes. When can we catch up?',
    fields: [
      ['pending', 'Routine tasks waiting now', 'int', 84, 0, 1000000],
      ['daily', 'New tasks each working day', 'int', 15, 0, 100000],
      ['available', 'Combined admin minutes per working day', 'int', 150, 0, 100000],
      ['duration', 'Minutes per complete task', 'int', 5, 1, 1440]
    ],
    steps: [
      'Count routine office tasks only and use net team time available for that work.',
      'Round capacity down to whole tasks, subtract incoming work and divide the backlog by the remaining daily capacity.',
      'Check whether the backlog shrinks and revisit the assumptions after a few working days.'
    ],
    limit: 'Assumes even arrivals and equal task durations. Exclude care requests and any work requiring individual prioritisation.',
    example: ['Working days to clear', '6'],
    run({ pending, daily, available, duration }) {
      const capacity = Math.floor(available / duration), spare = capacity - daily;
      return {
        'Working days to clear': !pending ? 'Already clear' : spare > 0 ? Math.ceil(pending / spare) : 'No spare daily capacity',
        'Whole tasks per day': capacity, 'Daily capacity after new tasks': spare,
        'Tasks left after five working days': Math.max(0, pending - 5 * spare)
      };
    }
  },
  {
    id: 'clinic-reception-cover',
    title: 'Reception desk cover',
    summary: 'Compare staffing with required reception desks every half hour and list the gaps before publishing a rota.',
    prompt: 'I need 2, 3, 3 and 2 staffed desks in half hours from 08:00. We have 2, 2, 1 and 3. Which periods lack cover?',
    fields: [
      ['start', 'First half hour starts at', 'time', '08:00'],
      ['required', 'Desks required each half hour, separated by commas', 'text', '2, 3, 3, 2'],
      ['staffed', 'Desks staffed each half hour, separated by commas', 'text', '2, 2, 1, 3']
    ],
    steps: [
      'Enter anonymous desk counts in matching half hours, allowing for breaks.',
      'Compare each interval on its own and multiply missing desks by 30 minutes.',
      'Review the listed gaps with the rota organiser before moving any cover.'
    ],
    limit: 'The required counts come from your own desk plan. Extra cover at another time cannot fill a gap.',
    example: ['Uncovered desk minutes', '90'],
    run({ start, required, staffed }) {
      const need = counts(required, 48, 1000), have = counts(staffed, 48, 1000);
      if (need.length !== have.length) throw Error('Use the same number of half hours in both fields.');
      const begin = minutes(start);
      const end = clock(begin + 30 * need.length);
      let short = 0, extra = 0;
      const gaps = [];
      need.forEach((n, i) => {
        const diff = n - have[i], t = begin + i * 30;
        short += Math.max(0, diff);
        extra += Math.max(0, -diff);
        if (diff > 0) gaps.push(clock(t) + '–' + clock(t + 30) + '  •  ' + diff + ' short');
      });
      return {
        'Uncovered desk minutes': 30 * short, 'Half hours with gaps': gaps.length,
        'Cover needed': gaps.join('\n') || 'All intervals covered', 'Extra desk minutes': extra * 30,
        'Period checked': start + '–' + end
      };
    }
  },
  {
    id: 'clinic-desk-notice',
    title: 'Reception desk relocation notice',
    summary: 'Prepare a sign and a spoken direction when a reception desk moves for part of the day.',
    prompt: 'I need to direct visitors from the main reception desk to the east reception desk from 10:00 until noon today.',
    fields: [
      ['from', 'Usual desk', 'select', 'Main reception', ['Main reception', 'East reception', 'West reception', 'Ground floor reception']],
      ['to', 'Temporary desk', 'select', 'East reception', ['Main reception', 'East reception', 'West reception', 'Ground floor reception']],
      ['start', 'Start today', 'time', '10:00'],
      ['end', 'Usual desk reopens today', 'time', '12:00']
    ],
    steps: [
      'Select two distinct desk names from the fictional location list and confirm the hours.',
      'Include the temporary desk and the usual desk’s reopening time in both directions.',
      'Verify the wording against local signs and remove the notice once the move ends.'
    ],
    limit: 'Use only if the desk labels match the signs on site. Confirm that the temporary desk can receive visitors.',
    example: ['Remove notice at', '12:00'],
    run({ from, to, start, end }) {
      if (from === to) throw Error('Choose a different temporary desk.');
      if (end <= start) throw Error('The usual desk must reopen later on the same day.');
      return {
        'Desk sign': from + ' is closed today from ' + start + ' to ' + end + '. Please use ' + to + ' during this time.',
        'Spoken direction during the move': 'Please go to ' + to + '. ' + from + ' will reopen at ' + end + ' today.',
        'Remove notice at': end
      };
    }
  },
  {
    id: 'clinic-reception-queue',
    title: 'Reception queue balance',
    summary: 'Reconstruct how many visitors remained in a reception queue at the end of each quarter hour from anonymous counts.',
    prompt: 'I started at 09:00 with three people waiting. In three quarter hours, 6, 9 and 2 joined and 4, 6 and 8 left the queue. When was it longest?',
    fields: [
      ['start', 'First interval starts at', 'time', '09:00'],
      ['initial', 'Waiting at the start', 'int', 3, 0, 10000],
      ['joined', 'Joined per quarter hour, separated by commas', 'text', '6, 9, 2'],
      ['left', 'Left the queue for any reason per quarter hour, separated by commas', 'text', '4, 6, 8']
    ],
    steps: [
      'Count everyone leaving the queue, including those served and those who left before service.',
      'Carry the opening count forward, adding arrivals and subtracting exits each quarter hour.',
      'Check the busiest recorded time against the desk log and confirm the closing count.'
    ],
    limit: 'Only interval boundaries are measured. The queue may have been longer between counts and no waiting time can be inferred.',
    example: ['Peak recorded queue', '8'],
    run({ start, initial, joined, left }) {
      const arrivals = counts(joined, 96), exits = counts(left, 96);
      if (arrivals.length !== exits.length) throw Error('Enter matching quarter hours for arrivals and exits.');
      let n = initial, peak = initial, peakTime = start;
      const log = arrivals.map((a, i) => {
        const end = clock(minutes(start) + 15 * (i + 1));
        n += a - exits[i];
        if (n < 0) throw Error('More people left than were available by ' + end + '. Check the counts.');
        if (n > peak) { peak = n; peakTime = end; }
        return end + '  •  ' + n;
      });
      return {
        'Peak recorded queue': peak, 'First recorded peak': peakTime, 'Waiting at close': n,
        'Queue at each interval end': log.join('\n')
      };
    }
  },
  {
    id: 'clinic-admin-allocation',
    title: 'Reception paperwork allocation',
    summary: 'Split a pile of routine office packs across colleagues and rotate who takes the extra packs next time.',
    prompt: 'I need to split 23 blank welcome packs among five reception colleagues. Start the extras with position four and tell me who starts next time.',
    fields: [
      ['packs', 'Blank packs to assemble', 'int', 23, 1, 100000],
      ['team', 'People available', 'int', 5, 1, 100],
      ['first', 'First position for extra packs, counting from 1', 'int', 4, 1, 100]
    ],
    steps: [
      'Use numbered positions in a fixed team order. Enter the starting position for extras.',
      'Divide packs equally, then give one extra in turn, wrapping back to the first position as needed.',
      'Pass on the pack counts and record the next starting position for the following batch.'
    ],
    limit: 'Use only for blank packs of equal effort. The rotation assumes the same team order each time.',
    example: ['Next starting position', '2'],
    run({ packs, team, first }) {
      if (first > team) throw Error('The starting position must be within the team.');
      const extra = packs % team, each = Math.floor(packs / team);
      const split = Array.from({ length: team }, (_, i) => {
        const getsExtra = (i + 1 - first + team) % team < extra;
        return 'Position ' + (i + 1) + '  •  ' + (each + Number(getsExtra));
      });
      return {
        'Packs per position': split.join('\n'), 'Next starting position': (first - 1 + extra) % team + 1,
        'Equal share before extras': each, 'Extra packs distributed': extra
      };
    }
  },
  {
    id: 'clinic-admin-slots',
    title: 'Office booking slots',
    summary: 'Lay out complete reception appointments for paperwork around a fixed break and leave time between bookings.',
    prompt: 'I have a paperwork desk from 09:00 to 11:30 with a break from 10:00 to 10:20. Fit 15-minute bookings with five minutes between them.',
    fields: [
      ['start', 'Desk opens', 'time', '09:00'],
      ['end', 'Desk closes', 'time', '11:30'],
      ['pause', 'Break starts', 'time', '10:00'],
      ['resume', 'Break ends', 'time', '10:20'],
      ['slot', 'Minutes per admin booking', 'int', 15, 1, 720],
      ['gap', 'Minutes between bookings', 'int', 5, 0, 180]
    ],
    steps: [
      'Use one desk, one day and the approved length of an administrative booking.',
      'Fit whole bookings on each side of the break. Count break time towards the gap between consecutive bookings.',
      'Check the proposed times against existing desk commitments before offering them.'
    ],
    limit: 'For reception paperwork only. The plan assumes one staff member and does not reserve any slots.',
    example: ['Complete bookings', '6'],
    run({ start, end, pause, resume, slot, gap }) {
      if (!(start < pause && pause < resume && resume < end)) throw Error('Place a positive break entirely inside one working day.');
      const list = [];
      let next = minutes(start), before = 0;
      for (const [a, b] of [[start, pause], [resume, end]]) {
        next = Math.max(next, minutes(a));
        while (next + slot <= minutes(b)) {
          list.push(clock(next) + '–' + clock(next + slot));
          if (a === start) before++;
          next += slot + gap;
        }
      }
      return {
        'Complete bookings': list.length, 'Before the break': before, 'After the break': list.length - before,
        'Proposed times': list.join('\n') || 'No complete slot fits'
      };
    }
  },
  {
    id: 'clinic-reception-survey',
    title: 'Reception feedback summary',
    summary: 'Summarise anonymous desk service ratings as a weighted average, median and share of four or five stars.',
    prompt: 'I have 2, 3, 5, 12 and 18 responses from one to five stars for reception service. What was the typical rating?',
    fields: [
      ['one', 'One-star ratings', 'int', 2, 0, 100000],
      ['two', 'Two-star ratings', 'int', 3, 0, 100000],
      ['three', 'Three-star ratings', 'int', 5, 0, 100000],
      ['four', 'Four-star ratings', 'int', 12, 0, 100000],
      ['five', 'Five-star ratings', 'int', 18, 0, 100000]
    ],
    steps: [
      'Use totals from the same reception question and rating scale. Exclude blank replies.',
      'Weight each score by its count. Find the middle score or average the two middle scores for an even total.',
      'Read the average and median alongside the number of replies and share of high ratings.'
    ],
    limit: 'Only respondents are represented. These ratings concern reception service and cannot assess quality of care.',
    example: ['Four or five stars', '75.0%'],
    run({ one, two, three, four, five }) {
      const votes = [one, two, three, four, five];
      const n = votes.reduce((sum, v) => sum + v, 0);
      if (!n) throw Error('Enter at least one reception rating.');
      const scoreAt = rank => {
        let total = 0;
        return 1 + votes.findIndex(v => (total += v) >= rank);
      };
      const median = (scoreAt(Math.floor((n + 1) / 2)) + scoreAt(Math.ceil((n + 1) / 2))) / 2;
      const mean = votes.reduce((sum, v, i) => sum + v * (i + 1), 0) / n;
      return { 'Responses': n, 'Average out of 5': mean.toFixed(2), 'Median out of 5': median, 'Four or five stars': rate(four + five, n) };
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
