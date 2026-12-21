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

function recordCode(code) {
  if (!/^[A-Za-z0-9][A-Za-z0-9 _/-]{0,23}$/.test(code)) {
    throw Error('Use a short code starting with a letter or digit. Use up to 24 characters.');
  }
  return code.toUpperCase();
}

function records(text, width, max = 100) {
  const lines = text.split(/\r?\n/);
  if (lines.length > max) throw Error('Enter no more than ' + max + ' lines.');
  const used = new Set();
  return lines.map((line, i) => {
    const cells = line.split(',').map(x => x.trim());
    if (cells.length !== width || cells.includes('')) {
      throw Error('Line ' + (i + 1) + ' needs ' + width + ' comma-separated values.');
    }
    const code = recordCode(cells[0]);
    if (used.has(code)) throw Error('Use each code once. Check ' + code + '.');
    used.add(code);
    return [code, ...cells.slice(1)];
  });
}

function quantity(cell, min = 0, max = 100000) {
  if (!/^\d{1,6}$/.test(cell) || +cell < min || +cell > max) {
    throw Error('Use whole numbers from ' + min + ' to ' + max + '.');
  }
  return Number(cell);
}

function minutes(time) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('Enter times in 24-hour format, such as 09:30.');
  const [hours, mins] = time.split(':');
  return Number(hours) * 60 + Number(mins);
}

function clock(n) {
  const time = String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  return n >= 1440 ? time + ' (day ' + (Math.floor(n / 1440) + 1) + ')' : time;
}

function dayIndex(day) {
  const date = new Date(day + 'T00:00:00Z');
  if (!/^(19|20|21)\d\d-\d\d-\d\d$/.test(day) || !Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== day) {
    throw Error('Use real dates from 1900 to 2199 in YYYY-MM-DD format.');
  }
  return date.valueOf() / 86400000;
}

const family = [
  {
    id: 'field-visit-route',
    title: 'Field visit running order',
    summary: 'Check a planned sequence of calls against arrival windows, estimated travel and the return to base.',
    prompt: 'I leave at 08:00 for job A, 20 minutes away, due 09:00 to 09:30 for 75 minutes. B is 30 minutes further, due 10:00 to 10:30 for 45 minutes. Can I return in 20 minutes by noon?',
    fields: [
      ['start', 'Departure from base', 'time', '08:00'],
      ['jobs', 'One line per job, code, travel minutes, earliest start, latest start, work minutes', 'textarea', 'A, 20, 09:00, 09:30, 75\nB, 30, 10:00, 10:30, 45'],
      ['back', 'Travel minutes back to base', 'int', 20, 0, 720],
      ['end', 'Planned return by', 'time', '12:00']
    ],
    steps: [
      'List calls in route order with travel from the previous stop. Include breaks and other planned time in the estimates.',
      'Take the later of arrival and earliest start. Flag any start past the promised window and carry the finish time forward.',
      'Review late starts and return time with dispatch before confirming the route.'
    ],
    limit: 'The order stays fixed and all promised starts fall on one day. Check travel estimates and site access separately.',
    example: ['Late starts', 'B  •  15 min late'],
    run({ start, jobs, back, end }) {
      if (end <= start) throw Error('Choose a return deadline after departure on the same day.');
      let t = minutes(start), waiting = 0, driving = back;
      const late = [], plan = [];
      for (const [code, travel, from, to, work] of records(jobs, 5, 30)) {
        const leg = quantity(travel, 0, 720), earliest = minutes(from), latest = minutes(to);
        if (latest < earliest) throw Error('Latest start precedes earliest start for ' + code + '.');
        const arrival = t + leg, begin = Math.max(arrival, earliest);
        driving += leg;
        waiting += begin - arrival;
        if (begin > latest) late.push(code + '  •  ' + (begin - latest) + ' min late');
        t = begin + quantity(work, 1, 720);
        plan.push(code + '  •  arrive ' + clock(arrival) + ', work ' + clock(begin) + '–' + clock(t));
      }
      return {
        'Late starts': late.join('\n') || 'None', 'Visit plan': plan.join('\n'), 'Return to base': clock(t + back),
        'Minutes past return deadline': Math.max(0, t + back - minutes(end)),
        'Travel minutes': driving, 'Waiting minutes': waiting
      };
    }
  },
  {
    id: 'contractor-parts-kits',
    title: 'Job kit shortfalls',
    summary: 'Find how many complete job kits you can pack and list the parts still needed after existing reservations.',
    prompt: 'I need 12 kits with two clips and one plate each. I have 25 clips and nine plates, with five clips reserved. What is missing?',
    fields: [
      ['kits', 'Kits required', 'int', 12, 1, 100000],
      ['parts', 'One line per part, code, units per kit, on hand, reserved elsewhere', 'textarea', 'Clip, 2, 25, 5\nPlate, 1, 9, 0']
    ],
    steps: [
      'Use a confirmed parts list for identical kits. Count stock and other reservations in the same units.',
      'Subtract reserved stock, divide by units per kit and round down. The lowest result limits complete kits.',
      'Set aside complete kits and check the shortfall list against incoming deliveries.'
    ],
    limit: 'This checks quantities only. Confirm part compatibility and actual stock with the job owner.',
    example: ['Requested kits ready to pack', '9'],
    run({ kits, parts }) {
      const stock = records(parts, 4).map(([part, units, total, held]) => {
        const perKit = quantity(units, 1), free = quantity(total) - quantity(held);
        if (free < 0) throw Error('Reservations exceed stock for ' + part + '.');
        return { part, sets: Math.floor(free / perKit), missing: kits * perKit - free };
      });
      const max = Math.min(...stock.map(p => p.sets));
      return {
        'Requested kits ready to pack': Math.min(kits, max), 'Incomplete kits': Math.max(0, kits - max),
        'Parts limiting capacity': stock.filter(p => p.sets === max).map(p => p.part).join(', '),
        'Extra units needed': stock.filter(p => p.missing > 0).map(p => p.part + '  •  ' + p.missing).join('\n') || 'None'
      };
    }
  },
  {
    id: 'contractor-job-review',
    title: 'Job closeout checklist',
    summary: 'Turn a visit outcome, work notes and outstanding items into an office checklist before a job is closed.',
    prompt: 'I have a return visit pending on job FS-204. The visit notes are filed, parts are outstanding and the customer update is due. What should the office chase?',
    fields: [
      ['code', 'Job code only', 'text', 'FS-204'],
      ['visit', 'Visit outcome', 'select', 'Return needed', ['Work finished', 'Return needed', 'No access']],
      ['notes', 'Visit notes', 'select', 'Filed', ['Filed', 'Missing']],
      ['parts', 'Parts record', 'select', 'Awaiting parts', ['No parts needed', 'Usage recorded', 'Awaiting parts', 'Usage missing']],
      ['update', 'Customer update', 'select', 'Due', ['Done', 'Due']]
    ],
    steps: [
      'Use the job code and the latest recorded visit outcome without entering personal details.',
      'Compare the outcome with the parts record, notes and customer update. Keep unresolved actions visible.',
      'Send the checklist through the normal office review process before changing the job record.'
    ],
    limit: 'An empty checklist still needs a human review. No job is closed and no message is sent.',
    example: ['Open actions', '3'],
    run({ code, visit, notes, parts, update }) {
      const job = recordCode(code), actions = [];
      if (notes === 'Missing') actions.push('Request the visit notes.');
      if (parts === 'Usage missing') actions.push('Confirm the quantities used and complete the parts record.');
      if (parts === 'Awaiting parts') actions.push(visit === 'Work finished'
        ? 'Reconcile the finished status with the outstanding parts.'
        : 'Confirm when the outstanding parts will be available.');
      if (visit === 'Return needed') actions.push('Agree a return visit with dispatch.');
      if (visit === 'No access') actions.push('Confirm site access before rearranging the visit.');
      if (update === 'Due') actions.push('Prepare the customer update for review.');
      return {
        'Office status': actions.length ? 'Keep open for follow-up' : 'Ready for office review', 'Job': job,
        'Open actions': actions.length, 'Checklist': actions.map(a => '☐ ' + a).join('\n') || 'Confirm the record with the job owner.'
      };
    }
  },
  {
    id: 'field-van-transfers',
    title: 'Van stock transfers',
    summary: 'Redistribute one item across vans while protecting each van’s target quantity and showing any remaining shortage.',
    prompt: 'I have 18, 3 and 5 of one item in vans A, B and C. Each van needs 10. What could move between them and what is still short?',
    fields: [
      ['vans', 'One line per van, van code, available units, target units', 'textarea', 'A, 18, 10\nB, 3, 10\nC, 5, 10']
    ],
    steps: [
      'Enter available counts for one item across at least two vans. Exclude stock already assigned to jobs.',
      'Move only units above target, filling shortages in the order entered until spare stock runs out.',
      'Check the proposed transfers with the crews and update both stock records after each move.'
    ],
    limit: 'Input order sets priority. This plan ignores van locations and transfer costs.',
    example: ['Units still short', '4'],
    run({ vans }) {
      const balances = records(vans, 3).map(([code, available, target]) => ({ code, balance: quantity(available) - quantity(target) }));
      if (balances.length < 2) throw Error('Enter at least two vans.');
      const sources = balances.filter(v => v.balance > 0), moves = [];
      let i = 0, moved = 0;
      for (const van of balances) {
        while (van.balance < 0 && i < sources.length) {
          const source = sources[i], n = Math.min(source.balance, -van.balance);
          source.balance -= n;
          van.balance += n;
          moved += n;
          moves.push(source.code + ' → ' + van.code + '  •  ' + n);
          if (!source.balance) i++;
        }
      }
      const short = balances.filter(v => v.balance < 0);
      return {
        'Transfer plan in units': moves.join('\n') || 'No transfer available or needed', 'Units moved': moved,
        'Units still short': short.reduce((sum, v) => sum - v.balance, 0),
        'Remaining shortages': short.map(v => v.code + '  •  ' + -v.balance).join('\n') || 'None',
        'Spare units left': sources.reduce((sum, v) => sum + v.balance, 0)
      };
    }
  },
  {
    id: 'field-repeat-visits',
    title: 'Recurring service dates',
    summary: 'Build a series of monthly visits from the original day of the month, flagging weekends and short months.',
    prompt: 'I need four monthly visits starting on 31 January 2028. Show any weekend dates and use the last available day in shorter months.',
    fields: [
      ['first', 'First visit', 'date', '2028-01-31'],
      ['months', 'Months between visits', 'int', 1, 1, 60],
      ['visits', 'Visit count including the first', 'int', 4, 1, 120]
    ],
    steps: [
      'Use the first agreed visit date and the interval in whole calendar months.',
      'Calculate every visit from the original day. Use month end only when that day is missing.',
      'Review weekend flags, local holidays and site opening times before booking.'
    ],
    limit: 'Weekends stay on the list. Dates are provisional and no appointments are created.',
    example: ['Short months adjusted', '2'],
    run({ first, months, visits }) {
      const [y, m, d] = first.split('-').map(Number);
      let adjusted = 0, weekends = 0;
      const dates = Array.from({ length: visits }, (_, i) => {
        const target = m - 1 + i * months;
        const last = new Date(Date.UTC(y, target + 1, 0)).getUTCDate();
        const date = new Date(Date.UTC(y, target, Math.min(d, last)));
        if (date.getUTCFullYear() > 2199) throw Error('Choose a series ending by December 2199.');
        const weekend = [0, 6].includes(date.getUTCDay());
        if (last < d) adjusted++;
        if (weekend) weekends++;
        return date.toISOString().slice(0, 10) + (last < d ? '  •  adjusted' : '') + (weekend ? '  •  weekend' : '');
      });
      return { 'Planned visits': dates.join('\n'), 'Short months adjusted': adjusted, 'Weekend visits': weekends };
    }
  },
  {
    id: 'field-access-request',
    title: 'Site access confirmation request',
    summary: 'Draft a message that distinguishes the crew’s arrival window from the time needed on site.',
    prompt: 'I need to confirm access for job SV-18 on 12 May 2027. We expect to arrive between 09:00 and 10:30, need 75 minutes and will meet at reception.',
    fields: [
      ['code', 'Job code only', 'text', 'SV-18'],
      ['date', 'Proposed date', 'date', '2027-05-12'],
      ['early', 'Earliest arrival', 'time', '09:00'],
      ['late', 'Latest arrival', 'time', '10:30'],
      ['duration', 'Expected minutes on site', 'int', 75, 1, 1440],
      ['point', 'Meeting point', 'select', 'Reception', ['Reception', 'Main entrance', 'Site office', 'Service desk']]
    ],
    steps: [
      'Use the job reference, proposed date and arrival window. Leave out private access details.',
      'Add the expected duration to the latest arrival to show how long access may be needed.',
      'Check the draft with dispatch and confirm availability through the usual contact channel.'
    ],
    limit: 'A draft does not confirm access or send a message. Keep keys, access codes and personal contacts out of the form.',
    example: ['Latest expected finish', '11:45'],
    run({ code, date, early, late, duration, point }) {
      if (late <= early) throw Error('Choose a latest arrival after the earliest arrival on the same day.');
      const finish = minutes(late) + duration;
      if (finish >= 1440) throw Error('Use this draft only for visits expected to finish before midnight.');
      const job = recordCode(code), day = date.split('-').reverse().join('/');
      return {
        'Draft message': 'Hello, could you confirm access for job ' + job + ' on ' + day + '? We expect to arrive between ' + early + ' and ' + late + ' and need about ' + duration + (duration === 1 ? ' minute' : ' minutes') + ' on site. Please allow access until ' + clock(finish) + '. Can someone meet us at the ' + point.toLowerCase() + '? Thank you.',
        'Latest expected finish': clock(finish), 'Arrival window in minutes': minutes(late) - minutes(early)
      };
    }
  },
  {
    id: 'field-first-visit-review',
    title: 'First visit completion review',
    summary: 'Measure completion on the first visit and break down return jobs by the reason recorded by the office.',
    prompt: 'I reviewed 40 first visits. We finished 28 and need returns on six for parts, four for access and two for other reasons. What drove the returns?',
    fields: [
      ['total', 'First visits reviewed', 'int', 40, 1, 1000000],
      ['done', 'Completed on first visit', 'int', 28, 0, 1000000],
      ['parts', 'Return for parts', 'int', 6, 0, 1000000],
      ['access', 'Return for access', 'int', 4, 0, 1000000],
      ['other', 'Return for another reason', 'int', 2, 0, 1000000]
    ],
    steps: [
      'Include only jobs intended to finish in one visit and use one primary return reason per job.',
      'Check that all outcomes add up, divide completions by first visits and rank the return reasons by count.',
      'Review the leading reasons with dispatch when preparing the next batch of bookings.'
    ],
    limit: 'Exclude planned multi-visit jobs and unresolved outcomes. Recorded reasons alone do not identify fault.',
    example: ['Completed on first visit', '70.0%'],
    run({ total, done, parts, access, other }) {
      if (done + parts + access + other !== total) throw Error('Count every first visit exactly once across the four outcomes.');
      const returns = total - done;
      const reasons = [['Parts', parts], ['Access', access], ['Other', other]].filter(([, n]) => n > 0);
      reasons.sort((a, b) => b[1] - a[1]);
      return {
        'Completed on first visit': (done * 100 / total).toFixed(1) + '%', 'Jobs requiring a return': returns,
        'Reasons and share of returns': reasons.map(([reason, n]) => reason + '  •  ' + n + ' (' + (100 * n / returns).toFixed(1) + '%)').join('\n') || 'No returns'
      };
    }
  },
  {
    id: 'contractor-equipment-returns',
    title: 'Equipment return diary',
    summary: 'Sort borrowed equipment by due date and separate overdue items from those due soon or later.',
    prompt: 'I am checking equipment on 5 March 2027. Kit A was due on 3 March, Kit B on 5 March and Kit C on 10 March. Which are due within two days?',
    fields: [
      ['asOf', 'Review date', 'date', '2027-03-05'],
      ['days', 'Days ahead to include after the review date', 'int', 2, 0, 365],
      ['items', 'One line per outstanding item, code, due date YYYY-MM-DD', 'textarea', 'Kit A, 2027-03-03\nKit B, 2027-03-05\nKit C, 2027-03-10']
    ],
    steps: [
      'List only equipment still out and the agreed return date for each code.',
      'Compare due dates with the review date in calendar days. Include today and the last day of the chosen window.',
      'Check recent returns and extensions before following up on the earliest items.'
    ],
    limit: 'Whole calendar dates only. Check any specific return time or depot opening hours separately.',
    example: ['Overdue items', '1'],
    run({ asOf, days, items }) {
      const review = dayIndex(asOf);
      const list = records(items, 2).map(([code, due]) => ({ code, due, diff: dayIndex(due) - review }));
      list.sort((a, b) => a.diff - b.diff);
      const overdue = [], soon = [], later = [];
      for (const { code, due, diff } of list) {
        const label = code + '  •  ' + due;
        if (diff < 0) overdue.push(label + ' (' + -diff + (diff === -1 ? ' day late)' : ' days late)'));
        else if (diff <= days) soon.push(label + (diff === 0 ? ' (today)' : ''));
        else later.push(label);
      }
      return {
        'Overdue items': overdue.length, 'Overdue list': overdue.join('\n') || 'None',
        'Due in review window': soon.join('\n') || 'None', 'Due later': later.join('\n') || 'None'
      };
    }
  },
  {
    id: 'field-time-log-check',
    title: 'Field time log check',
    summary: 'Reconcile the elapsed shift with travel, site work, breaks and admin entries, including overnight shifts.',
    prompt: 'I started at 21:30 and finished at 05:00. My log shows 85 minutes of travel, 280 on site, 30 on breaks and 40 on admin. What is missing?',
    fields: [
      ['start', 'Shift starts', 'time', '21:30'],
      ['end', 'Shift ends, earlier time means next day', 'time', '05:00'],
      ['travel', 'Travel minutes', 'int', 85, 0, 1439],
      ['work', 'Site work minutes', 'int', 280, 0, 1439],
      ['breaks', 'Break minutes', 'int', 30, 0, 1439],
      ['admin', 'Admin minutes', 'int', 40, 0, 1439]
    ],
    steps: [
      'Use one shift under 24 hours. Put each minute in just one category.',
      'Count through midnight if the finish clock is earlier. Compare the shift length with all logged minutes.',
      'Review the original time entries for gaps or double counting before submitting the log.'
    ],
    limit: 'Assumes a single clock with no time change. This review makes no pay or overtime calculations.',
    example: ['Unassigned minutes', '15'],
    run({ start, end, travel, work, breaks, admin }) {
      if (start === end) throw Error('Enter distinct start and finish times for a shift shorter than 24 hours.');
      const elapsed = (minutes(end) - minutes(start) + 1440) % 1440;
      const logged = travel + work + breaks + admin;
      return {
        'Unassigned minutes': Math.max(0, elapsed - logged), 'Minutes over the shift': Math.max(0, logged - elapsed),
        'Shift minutes': elapsed, 'Logged minutes': logged, 'Finish day': end < start ? 'Next day' : 'Same day'
      };
    }
  },
  {
    id: 'contractor-snag-groups',
    title: 'Snag list by trade',
    summary: 'Group outstanding snag references by trade and area to prepare a separate follow-up list for each crew.',
    prompt: 'I have snags S1 for painting in Hall, S2 for joinery in Lobby and S3 for painting in Hall. Group the job codes for each crew.',
    fields: [
      ['snags', 'One line per snag, reference, trade, area', 'textarea', 'S1, Painting, Hall\nS2, Joinery, Lobby\nS3, Painting, Hall']
    ],
    steps: [
      'Use one distinct snag reference per line with the assigned trade and a short area label.',
      'Group matching trades and areas without regard to case. Keep each reference in its original order.',
      'Check assignments and attach the corresponding job details before passing lists to the crews.'
    ],
    limit: 'Grouping follows the labels entered. The tool cannot assign a trade, prioritise work or confirm completion.',
    example: ['Trades', '2'],
    run({ snags }) {
      const crews = new Map();
      const all = records(snags, 3, 200);
      for (const [id, trade, area] of all) {
        const team = recordCode(trade), place = recordCode(area);
        if (!crews.has(team)) crews.set(team, new Map());
        const sites = crews.get(team);
        if (!sites.has(place)) sites.set(place, []);
        sites.get(place).push(id);
      }
      const sheets = [...crews].map(([trade, areas]) => {
        const lines = [...areas].map(([area, codes]) => area + '  •  ' + codes.join(', '));
        return [trade, ...lines].join('\n');
      });
      return { 'Crew lists': sheets.join('\n\n'), 'Trades': crews.size, 'Snags included': all.length };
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
