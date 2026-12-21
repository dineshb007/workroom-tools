'use strict';
(()=>{
const dayMs = 86400000;
function parseDay(value) {
  const iso = value.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  const millis = Date.parse(iso + 'T00:00:00Z');
  if (!Number.isFinite(millis) || new Date(millis).toISOString().slice(0,10) !== iso)
    throw Error('Use complete, valid dates such as 2027-01-14. Timed events are not supported.');
  return millis / dayMs;
}
const isoDay = day => new Date(day * dayMs).toISOString().slice(0,10);

// Share a short internal key across the two snapshots. Never return the source UID.
function reference(event, ids, number) {
  const ref = {number};
  if (ids && event.UID?.trim()) {
    if (!ids.has(event.UID)) ids.set(event.UID, ids.size + 1);
    ref.key = ids.get(event.UID);
    if (/^\+?\d+$/.test(event.SEQUENCE) && Number(event.SEQUENCE) <= 2147483647)
      ref.sequence = Number(event.SEQUENCE);
  }
  return ref;
}

function readCalendar(input, ids) {
  const stays = [], cancellations = [];
  let event, alarm = false, skipped = 0, started = false, ended = false, records = 0;
  for (const line of input.trim().replace(/\r\n?/g,'\n').replace(/\n[ \t]/g,'').split('\n')) {
    const colon = line.indexOf(':');
    if (colon < 0 && line.trim()) throw Error('A calendar line is incomplete. Use the original .ics export.');
    const property = line.slice(0,colon).toUpperCase();
    const name = property.split(';')[0];
    const value = line.slice(colon+1).trim().toUpperCase();
    if (name === 'BEGIN' && value === 'VCALENDAR') {
      if (started) throw Error('Use one calendar per input.');
      started = true;
    } else if (name === 'METHOD' && !event && value !== 'PUBLISH') {
      throw Error('This looks like a scheduling message. Export a full all-day calendar from each source.');
    } else if (name === 'END' && value === 'VCALENDAR') {
      if (event || !started || ended) throw Error('Check the start and end of the calendar.');
      ended = true;
    } else if (name === 'BEGIN' && value === 'VEVENT') {
      if (event || !started || ended) throw Error('Unexpected event. Use a complete .ics file.');
      event = Object.create(null);
      records++;
    } else if (name === 'END' && value === 'VEVENT') {
      if (!event || alarm) throw Error('Incomplete event.');
      if (event.STATUS === 'CANCELLED' || event.TRANSP === 'TRANSPARENT') {
        skipped++;
        if (event.STATUS === 'CANCELLED' && ids && event.UID?.trim()) {
          if (['RRULE','RDATE','EXDATE','EXRULE','RECURRENCE-ID'].some(k=>k in event))
            throw Error('A cancellation may refer to just one occurrence. Export individual all-day stays.');
          cancellations.push(reference(event,ids,records));
          if (cancellations.length > 2000) throw Error('Limit each file to 2,000 cancellations.');
        }
      } else {
        if (['RRULE','RDATE','EXDATE','EXRULE','RECURRENCE-ID','DURATION'].some(k=>k in event))
          throw Error('Repeating events, exceptions and DURATION are unsupported. Export individual all-day stays.');
        if (!event.DTSTART) throw Error('A stay has no start date.');
        const start = parseDay(event.DTSTART);
        const end = 'DTEND' in event ? parseDay(event.DTEND) : start + 1;
        if (end <= start) throw Error('A departure must be later than its arrival.');
        stays.push({start,end,...reference(event,ids,records)});
        if (stays.length > 2000) throw Error('Limit each file to 2,000 active stays.');
      }
      event = null;
    } else if (event && name === 'BEGIN' && value === 'VALARM') alarm = true;
    else if (event && name === 'END' && value === 'VALARM') alarm = false;
    else if (event && !alarm && ['UID','SEQUENCE','DTSTART','DTEND','STATUS','TRANSP','RRULE','RDATE','EXDATE','EXRULE','RECURRENCE-ID','DURATION'].includes(name)) {
      if (name in event) throw Error('A calendar event repeats a field. Check the export.');
      if (/^DT(START|END)$/.test(name) && (!/^\d{8}$/.test(value) || /;VALUE=DATE-TIME/.test(property)))
        throw Error('Only all-day bookings are supported. Timed bookings need timezone-aware review.');
      event[name] = name === 'UID' ? line.slice(colon+1) : value;
    }
  }
  if (event || !ended) throw Error('Use a complete .ics file with BEGIN:VCALENDAR and END:VCALENDAR.');
  return {stays, skipped, cancellations};
}

function booking({first, second}) {
  const ids = new Map();
  const a = readCalendar(first, ids), b = readCalendar(second, ids);
  const rows = [], flags = [];
  const revision = stay => stay.sequence == null ? '' : ' (revision '+stay.sequence+')';
  const range = stay => isoDay(stay.start)+' to '+isoDay(stay.end)+revision(stay);
  let matches = 0, turns = 0, differences = 0, comparison;
  for (const left of a.stays) for (const right of b.stays) {
    const start = Math.max(left.start, right.start), end = Math.min(left.end, right.end);
    const shared = left.key !== undefined && left.key === right.key;
    if (end < start && !shared) continue;
    if (rows.length >= 10000) throw Error('More than 10,000 pairs. Split the exports into smaller periods.');
    const same = left.start === right.start && left.end === right.end;
    if (end === start) turns++;
    if (end > start) matches++;
    const row = [end < start ? 'Separate dates' : end === start ? 'Turnover' : same ? 'Same dates' : 'Overlap',
      'A'+left.number, 'B'+right.number, end < start ? '' : isoDay(start), end < start ? '' : isoDay(end), Math.max(0,end-start)];
    if (shared) {
      const message = same ? 'Same ID and dates' : 'Same ID, different dates';
      flags.push([rows.length, message+'. A '+range(left)+'. B '+range(right)+'.']);
      if (!same) {
        differences++;
        comparison ??= [left,right].map((stay,i)=>({start:stay.start,end:stay.end,label:row[i+1]+' · '+range(stay)}));
      }
    }
    rows.push(row);
  }
  // A cancelled event has no occupied nights. Match it separately, in both directions.
  let cancellationCount = 0, firstCancellation;
  function checkCancellations(active,cancelled,activeFile) {
    const byId = new Map();
    for (const item of cancelled) {
      if (!byId.has(item.key)) byId.set(item.key,[]);
      byId.get(item.key).push(item);
    }
    for (const stay of active) for (const item of byId.get(stay.key) || []) {
      if (rows.length >= 10000) throw Error('More than 10,000 pairs. Split the exports into smaller periods.');
      const other = activeFile==='A' ? 'B' : 'A';
      const status = activeFile+stay.number+' active '+range(stay)+'. '+other+item.number+' marked cancelled'+revision(item)+'.';
      const [left,right] = activeFile==='A' ? [stay,item] : [item,stay];
      firstCancellation ??= {activeFile, start:isoDay(stay.start), end:isoDay(stay.end),
        revisions:[left.sequence ?? null, right.sequence ?? null]};
      flags.push([rows.length,status]);
      rows.push(['Cancellation check','A'+left.number,'B'+right.number,'','',0]);
      cancellationCount++;
    }
  }
  checkCancellations(a.stays,b.cancellations,'A');
  checkCancellations(b.stays,a.cancellations,'B');
  const cols = ['Review','File A','File B','From','Until (exclusive)','Nights'];
  if (flags.length) {
    cols.push('Calendar check');
    for (const row of rows) row.push('');
    for (const [index,message] of flags) rows[index][6] = message;
  }
  const priority = row => row[0]==='Cancellation check' ? 3 : !row[6] ? 0 : row[0] === 'Same dates' ? 1 : 2;
  rows.sort((x,y)=>priority(y)-priority(x) || x[3].localeCompare(y[3]) || y[5]-x[5]);
  const skipped=a.skipped+b.skipped;
  const counts=a.stays.length+' × '+b.stays.length+' active stays compared. '+
    (skipped ? skipped+' cancelled or transparent '+(skipped===1?'event':'events')+' excluded from night totals. ' : '');
  const notes=[];
  if (cancellationCount) notes.push('The same booking ID has two statuses. Check the original reservation before reopening dates.');
  if (differences) notes.push('The same calendar ID appears with different dates. Check both stays before changing availability.');
  if (!cancellationCount) notes.push(counts+(differences?'Only nights shared by both stays count here.':'Same dates may be a mirrored stay. Check both systems before acting.'));
  return {
    headline: (cancellationCount ? cancellationCount+(cancellationCount===1?' cancellation':' cancellations')+' to check · ' : '')+
      matches+' overlapping '+(matches===1?'pair':'pairs')+' · '+turns+(turns===1?' turnover':' turnovers')+
      (differences?' · '+differences+(differences===1?' date mismatch':' date mismatches'):''),
    note: notes.join(' '),
    cols, rows, comparison, cancellationCount, firstCancellation, filename:'stay-review.csv'
  };
}

function locateCSV({csv, delimiter='Comma', header='Yes'}={}) {
  const separator = new Map([['Comma', ','], ['Semicolon', ';'], ['Tab', '\t']]).get(delimiter);
  if (!separator) throw Error('Choose Comma, Semicolon or Tab.');
  if (header !== 'Yes' && header !== 'No') throw Error('Choose Yes or No for a header.');
  if (typeof csv !== 'string' || csv === '' || csv === '\uFEFF') throw Error('Enter at least one CSV record.');
  if (csv.length > 2 * 1024 * 1024) throw Error('Use at most 2,097,152 UTF-16 code units per scan.');
  if (csv.includes('\0')) throw Error('Use plain CSV text without null characters.');

  // Walk the original text without materialising any cell values.
  const rows = [], headerSize = header === 'Yes' ? 1 : 0;
  const newline = c => c === '\n' || c === '\r';
  let i = csv.charCodeAt(0) === 0xfeff ? 1 : 0;
  let line = 1, column = 1 + i, record = 1, field = 1, state = 'start';
  let openLine, openColumn, excess, width = 0, total = 0, findings = 0;
  let recovered = false, unclosed = false;

  function report(issue, detail, atLine = line, atColumn = column, atField = field) {
    findings++;
    if (rows.length >= 1000) return;
    const row = [atLine, atColumn, record, record - headerSize || 'Header', atField, issue, detail];
    rows.push(row);
    return row;
  }

  function finish() {
    total += field;
    if (total > 250000) throw Error('Use at most 250,000 fields per scan.');
    const counts = 'Expected ' + width + ', counted ' + field + '.';
    const caution = recovered ? ' Count is tentative.' : '';
    if (record === 1) width = field;
    else if (excess) excess[6] = counts + ' Check this separator.' + caution;
    else if (field < width && !unclosed) {
      report('Too few fields', counts + ' Check the record end.' + caution, line, column, field + 1);
    }
    excess = undefined;
    record++;
    field = 1;
    state = 'start';
  }

  while (i < csv.length) {
    const c = csv[i], next = csv[i+1];
    if (newline(c)) {
      if (state !== 'quoted') finish();
      i += c === '\r' && next === '\n' ? 2 : 1;
      line++;
      column = 1;
      continue;
    }
    if (state === 'quoted') {
      if (c === '"') {
        if (next === '"') {
          i += 2;
          column += 2;
          continue;
        }
        if (next === undefined || next === separator || newline(next)) state = 'plain';
        else {
          report('Unexpected quote', 'Check for a missing double quote or text after a closing quote. Field boundary uncertain.');
          state = 'recover';
          recovered = true;
        }
      }
    } else if (c === separator) {
      // Keep the separator location in source order. Fill in the count at record end.
      if (field === width) excess = report('Too many fields', '', line, column, field + 1);
      field++;
      state = 'start';
    } else if (state === 'start' && c === '"') {
      openLine = line;
      openColumn = column;
      state = 'quoted';
    } else if (state !== 'recover') {
      if (c === '"') {
        report('Unexpected quote', 'Quote inside an unquoted field. Field boundary uncertain.');
        state = 'recover';
        recovered = true;
      } else state = 'plain';
    }
    // After the first malformed quote in a field, resume at the next separator or line break.
    i += csv.codePointAt(i) > 0xffff ? 2 : 1;
    column++;
  }
  if (state === 'quoted') {
    unclosed = true;
    report('Unclosed quote', 'No closing quote before the end of input. Later record boundaries are uncertain.', openLine, openColumn);
  }
  if (unclosed || !newline(csv.at(-1))) finish();

  const records = record - 1;
  const headline = findings + (findings === 1 ? ' issue' : ' issues') + ' · ' +
    records + (records === 1 ? ' record' : ' records') + (findings > rows.length ? ' · first 1,000 issues only' : '');
  const note = [
    'Positions start at 1. Columns count Unicode characters, including tabs as one each.',
    headerSize ? 'Record 1 is the header.' : 'Record 1 is data row 1.',
    'The first record sets the width to ' + width + (width === 1 ? ' field.' : ' fields.'),
    width === 1 ? 'Check the delimiter if you expected more columns.' : '',
    records === 1 ? 'No second record to compare.' : '',
    recovered ? 'After a malformed quote, the next separator or line break is treated as a tentative boundary.' : '',
    unclosed ? 'The last open quote may hide later records.' : ''
  ].filter(Boolean).join(' ');
  return {headline, note, cols: ['Line', 'Column', 'Record', 'Data row', 'Field', 'Issue', 'Detail'], rows, filename: 'csv-locations.csv'};
}

function timestamp(t) {
  const m = /^(\d{1,3}):([0-5]\d):([0-5]\d)(?:[.,](\d{1,3}))?$/.exec(t.trim());
  if (!m) throw Error('Use timestamps like 00:03:14,250. Minutes and seconds must be 00–59.');
  return ((Number(m[1])*60+Number(m[2]))*60+Number(m[3]))*1000+Number((m[4]||'').padEnd(3,'0'));
}
function stamp(ms) {
  const pad = n=>String(n).padStart(2,'0');
  return [Math.floor(ms/3600000), Math.floor(ms/60000)%60, Math.floor(ms/1000)%60].map(pad).join(':')+','+String(ms%1000).padStart(3,'0');
}
// A cue ends just before its end timestamp. Count every pair, including nested
// and out-of-order cues, but bound the report even if all cues coincide.
function cueOverlaps(cues) {
  const limit=10000, rows=[], active=new Set();
  const ending=[...cues].sort((a,b)=>a.end-b.end);
  let expires=0,total=0,first=null;
  for(const cue of cues.sort((a,b)=>a.start-b.start || a.number-b.number)) {
    while(ending[expires]?.end<=cue.start) active.delete(ending[expires++]);
    total+=active.size;
    if(rows.length<limit) for(const other of active) {
      const end=Math.min(cue.end,other.end);
      if(!first)first=[other,cue];
      rows.push([other.number,cue.number,stamp(cue.start),stamp(end),end-cue.start]);
      if(rows.length===limit)break;
    }
    active.add(cue);
  }
  return {total,first,cols:['Cue A','Cue B','Shared from','Until','Overlap (ms)'],rows};
}
// Use position in the file. Printed SRT numbers can repeat or start above one.
// Keep the separators so a partial edit only rewrites the selected timestamps.
function shiftSelected(srt,range) {
  if (!range || typeof range!=='object' || Array.isArray(range) ||
      Object.keys(range).some(key=>!['first','last','offsetMs'].includes(key)))
    throw Error('Use a range with first, optional last and offsetMs.');
  const {first,last,offsetMs}=range;
  if (!Number.isSafeInteger(first) || first<1 ||
      (last!==undefined && (!Number.isSafeInteger(last) || last<first)))
    throw Error('Count cues from 1 in file order. The last cue cannot come before the first.');
  if (!Number.isSafeInteger(offsetMs) || !offsetMs || Math.abs(offsetMs)>=3600000000)
    throw Error('Choose a non-zero shift in whole milliseconds below 1,000 hours.');
  if (typeof srt!=='string' || !srt.trim() || srt.includes('\0')) throw Error('Choose a plain UTF-8 SRT file.');
  const parts=srt.split(/(\r\n|\r|\n)/),cues=[],rows=[];
  let priorStart=-1,leftEdge,rightEdge;
  for (let i=0;i<parts.length;) {
    if (!parts[i].trim()) {i+=2;continue;}
    const number=cues.length+1;
    if (/^\s*\d+\s*$/.test(parts[i])) i+=2;
    const timing=i;
    const match=/^(\s*)(\S+)([ \t]+-->[ \t]+)(\S+)(.*)$/.exec(parts[i]||'');
    i+=2;
    if (!match || !parts[i]?.trim()) throw Error('Check the timing and text of cue '+number+'.');
    while (i<parts.length && parts[i].trim()) {
      if (/^\s*\d+:\d+:\d+.*-->/.test(parts[i])) throw Error('Add a blank line after cue '+number+'.');
      i+=2;
    }
    const a=timestamp(match[2]),b=timestamp(match[4]);
    if (b<=a) throw Error('The end of cue '+number+' must follow its start.');
    if (a<priorStart) throw Error('Cue '+number+' starts out of order. Check the sequence before moving a section.');
    priorStart=a;
    const selected=number>=first && (last===undefined || number<=last);
    const start=selected?a+offsetMs:a, end=selected?b+offsetMs:b;
    if (start<0 || end>=3600000000)
      throw Error('Cue '+number+' would be before zero or past 999 hours. Use a smaller shift.');
    const cue={number,start,end};
    // Include long earlier cues, even if a shorter neighbour finishes first.
    if(number<first && (!leftEdge || end>leftEdge.end))leftEdge=cue;
    if(selected && (!rightEdge || end>rightEdge.end))rightEdge=cue;
    const edge=number===first && offsetMs<0 ? leftEdge :
      last!==undefined && number===last+1 && offsetMs>0 ? rightEdge : null;
    if(edge && edge.end>start)
      throw Error('Cues '+edge.number+' and '+number+' would collide or switch order. Try a smaller shift or check which cues belong together.');
    if(selected) {
      const newStart=stamp(start), newEnd=stamp(end);
      parts[timing]=match[1]+newStart+match[3]+newEnd+match[5];
      rows.push([number,match[2],newStart,newEnd]);
    }
    cues.push(cue);
  }
  if (!rows.length || last>cues.length)
    throw Error('This file has '+cues.length+(cues.length===1?' cue.':' cues.')+' Count from 1 in file order.');
  const total=cues.length,kept=total-rows.length,until=last??total;
  const change=Math.abs(offsetMs)/1000+' s '+(offsetMs<0?'earlier':'later');
  const overlaps=cueOverlaps(cues);
  const warning=overlaps.total?overlaps.total+(overlaps.total===1?' overlap':' overlaps')+' to review.':'No overlaps found.';
  return {
    headline:rows.length+(rows.length===1?' cue moved ':' cues moved ')+change,
    note:kept+(kept===1?' cue unchanged. ':' cues unchanged. ')+warning+
      (overlaps.total>overlaps.rows.length?' The report lists the first 10,000 pairs.':'')+' Listen on both sides of the edit.',
    selection:{first,last:until,total,offsetMs},overlaps,
    cols:['Cue','Original start','New start','New end'],rows,text:parts.join(''),filename:'shifted-section.srt'
  };
}
function subtitles({srt, from1, to1, from2='', to2='',reviewOnly=false,range}) {
  if(typeof reviewOnly!=='boolean')throw Error('Set reviewOnly to true or false.');
  if(range!==undefined) {
    if(reviewOnly || from1 || to1 || from2 || to2)
      throw Error('Use a cue range on its own. Leave out timing anchors and reviewOnly.');
    return shiftSelected(srt,range);
  }
  if(reviewOnly){from1=to1='0:00:00';from2=to2='';}
  const x=timestamp(from1), y=timestamp(to1);
  let scale=1;
  if (from2.trim() || to2.trim()) {
    if (!from2.trim() || !to2.trim()) throw Error('Complete both second timestamps or leave both empty for a constant shift.');
    const x2=timestamp(from2), y2=timestamp(to2);
    if (x2<=x || y2<=y) throw Error('The second pair must be later than the first in both columns.');
    scale=(y2-y)/(x2-x);
  }
  const move=ms=>Math.round(y+(ms-x)*scale);
  const rows=[], cues=[];
  const edited=srt.trim().replace(/\r\n?/g,'\n').split(/\n[ \t]*\n+/).map((block,i)=>{
    const lines=block.split('\n');
    const j=/^\s*\d+\s*$/.test(lines[0])?1:0;
    const match=/^\s*(\S+)\s+-->\s+(\S+)(.*)$/.exec(lines[j]);
    if (!match || !lines.slice(j+1).join('').trim() || lines.slice(j+1).some(line=>/^\s*\d+:\d+:\d+.*-->/.test(line)))
      throw Error('Check the timing, text and blank line around cue '+(i+1)+'.');
    const a=move(timestamp(match[1])), b=move(timestamp(match[2]));
    if (a<0 || b<=a || b>=3600000000) throw Error('Cue '+(i+1)+' would end up negative, empty, reversed or past 999 hours. Check the anchors.');
    cues.push({number:i+1,start:a,end:b});
    if(reviewOnly)return '';
    rows.push([i+1,match[1],stamp(a),stamp(b)]);
    lines[j]=stamp(a)+' --> '+stamp(b)+match[3];
    return lines.join('\r\n');
  });
  const overlaps=cueOverlaps(cues);
  const warning=overlaps.total?overlaps.total+(overlaps.total===1?' overlap':' overlaps')+' to review':'No overlaps found';
  const detail=overlaps.total?' Cue numbers follow file order. Two voices may share time on purpose.':' Cues that meet exactly are fine.';
  const cap=overlaps.total>overlaps.rows.length?' The report lists the first 10,000 pairs.':'';
  if(reviewOnly)return {headline:warning,note:cues.length+(cues.length===1?' cue':' cues')+' checked. No times changed.'+detail+cap,
    cols:overlaps.cols,rows:overlaps.rows,first:overlaps.first,filename:'subtitle-overlaps.csv'};
  return {headline:rows.length+(rows.length===1?' cue retimed':' cues retimed'), overlaps,
    note:warning+'.'+(overlaps.total?detail+cap:'')+' Timing scale ×'+scale.toFixed(6)+'. Verify a cue near the middle and check for cuts before publishing.',
    cols:['Cue','Original start','New start','New end'],rows, text:edited.join('\r\n\r\n')+'\r\n',filename:'retimed.srt'};
}

function readCSV(input) {
  const text=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const rows=[];
  let field='', fields=[], quoting=false, closed=false, line=1, start=1, count=0;
  for (let i=0;i<=text.length;i++) {
    const c=text[i]??'\n';
    if (quoting) {
      if (c==='"') {
        if (text[i+1]==='"') {field+='"';i++;}
        else {quoting=false;closed=true;}
      } else {field+=c; if (c==='\n') line++;}
    } else if (c===',' || c==='\n') {
      if (++count>250000) throw Error('Split the file into fewer than 250,000 cells per run.');
      fields.push(field); field=''; closed=false;
      if (c==='\n') {
        if (fields.length>1 || fields[0].trim()) rows.push({line:start,fields});
        fields=[]; start=++line;
      }
    } else if (c==='"' && field==='' && !closed) quoting=true;
    else if (closed || c==='"') throw Error('Unexpected quote or character on CSV line '+line+'.');
    else field+=c;
  }
  if (quoting) throw Error('Unclosed quote starting on CSV line '+start+'.');
  if (rows.length<2) throw Error('Include a header row followed by at least one record, separated by commas.');
  const header=rows.shift().fields.map(x=>x.trim().toLowerCase());
  for (const r of rows) if (r.fields.length!==header.length)
    throw Error('Wrong number of columns at line '+r.line+'. Quote fields containing commas.');
  return {header,rows};
}
function mapCSVColumns({csv,names}) {
  const keys=names.trim().split(/\r\n?|\n/).map(s=>s.trim());
  if(!keys.length||keys.length>100||keys.some(k=>!k||k.length>100||['__proto__','prototype','constructor'].includes(k)))
    throw Error('Use 1 to 100 short column names. Leave out blank lines and reserved object properties.');
  if(new Set(keys).size!==keys.length)throw Error('Column names must be unique. A repeated name would replace a value.');
  const header=keys.map(k=>'"'+k.replaceAll('"','""')+'"').join(',');
  let parsed;
  try{parsed=readCSV(header+'\n'+csv.replace(/^\uFEFF/,''));}
  catch(error){
    if(error.message.startsWith('Include a header'))throw Error('Include at least one data row.');
    throw Error(error.message.replace(/line (\d+)/,(_,n)=>'line '+Math.max(1,Number(n)-1)));
  }
  if(parsed.rows.length>20000)throw Error('Use 20,000 rows or fewer per batch.');
  if(keys.reduce((n,k)=>n+k.length,0)*parsed.rows.length>4000000)throw Error('Use fewer rows or shorter names to keep the export small.');
  const records=parsed.rows.map(r=>Object.fromEntries(keys.map((key,i)=>[key,r.fields[i]])));
  return {headline:records.length+(records.length===1?' record':' records')+' · '+keys.length+' columns',
    note:'The first record is included. Values remain strings, blank lines are skipped and line endings use LF.',
    text:JSON.stringify(records,null,2),filename:'named-records.json'};
}
function toCSV(rows) {
  return rows.map(row=>row.map(value=>{
    const s=String(value);
    // Treat untrusted cells as text when opened in spreadsheet programs.
    const prefix=/^[\s\u0000-\u001f]*[=+@\-＝＋－＠]|^[\t\r\n]/u.test(s) ? "'" : "";
    return '"'+prefix+s.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n')+'\r\n';
}
function inventory({csv, column=''}) {
  const {header,rows:items}=readCSV(csv);
  const names=column.trim()?[column.trim().toLowerCase()]:['sku','variant sku','variant_sku'];
  const choices=header.flatMap((name,i)=>names.includes(name)?[i]:[]);
  if (choices.length!==1) throw Error('Specify one unique SKU column by its exact header name.');
  const counts=new Map();
  const keys=items.map(({fields})=>{
    const raw=fields[choices[0]], key=raw.trim().normalize('NFC').toUpperCase();
    if (key.length>256) throw Error('A SKU exceeds 256 characters. Check the column.');
    counts.set(key,(counts.get(key)||0)+1);
    return {raw,key};
  });
  const rows=[], first=new Map();
  keys.forEach(({raw,key},i)=>{
    if (!first.has(key)) first.set(key,items[i].line);
    const issues=[];
    if (!key) issues.push('Blank');
    else if (counts.get(key)>1) issues.push('Collision');
    if (raw.trim()!==raw) issues.push('Edge spaces');
    if (issues.length) rows.push([items[i].line,raw,issues.join(' + '),key?first.get(key):'',key?counts.get(key):'']);
  });
  const groups=[...counts].filter(([key,n])=>key&&n>1).length;
  return {headline:groups+(groups===1?' collision group · ':' collision groups · ')+(counts.get('')||0)+' blank',
    note:items.length+' records checked. Matching ignores case and outside spaces. Check intentional blanks such as extra image rows. No records are removed.',
    rows,cols:['Line','Original SKU','Review','First line','Group size'],filename:'sku-review.csv'};
}

function redirects({csv}) {
  const {header,rows:items}=readCSV(csv);
  if (header.length!==2 || !['from,to','source,target','old,new'].includes(header.join(',')))
    throw Error('Use the two headers from,to and one root-relative path pair per row.');
  const graph=new Map(), conflicts=new Set(), duplicate=new Set(), memo=new Map();
  for (const {fields:[a,b],line} of items) {
    for (const p of [a,b]) if (!/^\/(?!\/)[^\s\\?#\u0000-\u001f]*$/.test(p) || p.length>2048 || /(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(p))
      throw Error('Line '+line+' needs two paths starting with /, without spaces, dot segments, queries or fragments.');
    if (graph.has(a)) {
      if (graph.get(a)!==b) conflicts.add(a); else duplicate.add(a);
    } else graph.set(a,b);
  }
  // Resolve each edge once, even on long chains. Never suggest an end for an unsafe route.
  for (const origin of graph.keys()) {
    const path=[], seen=new Set();
    let at=origin;
    while (graph.has(at) && !memo.has(at) && !conflicts.has(at) && !seen.has(at)) {
      seen.add(at); path.push(at); at=graph.get(at);
    }
    if (conflicts.has(at)) memo.set(at,{error:'Conflict'});
    let result=memo.get(at) || (seen.has(at) ? {error:'Loop'} : {target:at,hops:0});
    for (let i=path.length-1;i>=0;i--) {
      result=result.error ? result : {target:result.target,hops:result.hops+1};
      memo.set(path[i],result);
    }
  }
  let blocked=0,chains=0;
  const rows=items.map(({fields:[a,b],line})=>{
    const {error,hops,target}=memo.get(a);
    if (error) blocked++;
    if (hops>1) chains++;
    const status=error || (hops>1?'Chain':'Direct');
    return [line,a,b,status+(duplicate.has(a)?' + duplicate':''),hops??'',target??''];
  });
  return {headline:blocked+' blocked rows · '+chains+(chains===1?' chain':' chains'),note:'Exact path comparison, including case and trailing slashes. A loop or conflict can occur further down a route. Check suggested targets on staging before applying.',
    cols:['Line','From','To','Route','Hops','Suggested end'],rows,filename:'redirect-review.csv'};
}

function clockMinutes(time) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('Use a 24-hour time such as 09:00.');
  return Number(time.slice(0,2))*60+Number(time.slice(3));
}
function meeting({date, duration, people}) {
  const midnight = Date.parse(date+'T00:00:00Z');
  if (!/^20\d\d-\d\d-\d\d$/.test(date) || !Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0,10)!==date)
    throw Error('Choose a valid date in 2000–2099.');
  const length=Number(duration);
  if (!Number.isInteger(length) || length<1 || length>240) throw Error('Use a duration between 1 and 240 minutes.');
  if (people.length<2 || people.length>8) throw Error('Use two to eight time zones.');
  const zones=people.map(({zone,start,end})=>{
    let format;
    try {
      if (!zone.trim()) throw Error();
      format=new Intl.DateTimeFormat('sv-SE',{timeZone:zone.trim(),year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    } catch {throw Error('Choose a valid IANA time zone such as Europe/London.');}
    const a=clockMinutes(start), b=clockMinutes(end);
    if (a===b) throw Error('Set distinct opening and closing times. Overnight shifts are supported.');
    return {name:zone.trim(),format,a,b};
  });
  // Work in actual elapsed minutes so repeated or missing local hours are unambiguous.
  const rows=[], epoch=midnight-14*3600000;
  const total=(14+24+12)*60;
  const availability=zones.map(({format,a,b},index)=>{
    const blocked=[0], labels=[];
    for (let i=0;i<total+length;i++) {
      const values={};
      for (const part of format.formatToParts(epoch+i*60000)) values[part.type]=part.value;
      const {year,month,day,hour,minute}=values;
      const local=Number(hour)*60+Number(minute);
      const open=a<b?local>=a&&local<b:local>=a||local<b;
      blocked.push(blocked[i]+(open?0:1));
      if (i%15===0) labels[i]=year+'-'+month+'-'+day+' '+hour+':'+minute;
    }
    return {blocked,labels};
  });
  for (let i=0;i<total;i+=15) {
    if (!availability[0].labels[i].startsWith(date)) continue;
    if (availability.every(({blocked})=>blocked[i]===blocked[i+length])) {
      rows.push([new Date(epoch+i*60000).toISOString().slice(0,16).replace('T',' '),
        ...availability.map(({labels})=>labels[i].slice(5))]);
    }
  }
  return {headline:rows.length+' shared start '+(rows.length===1?'time':'times'),
    note:rows.length?'Each '+length+'-minute slot fits every window. Local starts show month-day and hour. UTC distinguishes repeated hours.':'No shared slot on this grid. Widen a window, shorten the meeting or choose another day.',
    cols:['UTC start',...zones.map(x=>x.name)],rows,filename:'meeting-options.csv'};
}

function clean(value,name,max=140) {
  if (!value?.trim() || value.length>max || /[\u0000-\u001f]/.test(value)) throw Error('Enter a single line of up to '+max+' characters for '+name+'.');
  return value.trim();
}

function handover({title,tasks}) {
  const priorities=['Urgent','Today','Watch'];
  if (!tasks.length || tasks.length>50) throw Error('Include 1–50 open tasks.');
  const rows=tasks.map(({priority,owner,due,task})=>{
    if (!priorities.includes(priority)) throw Error('Choose a priority for every task.');
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(due)) throw Error('Include a due time in 24-hour format.');
    return [priority,due,clean(owner,'department',60),clean(task,'action',240)];
  }).sort((a,b)=>priorities.indexOf(a[0])-priorities.indexOf(b[0]) || a[1].localeCompare(b[1]));
  const urgent=rows.filter(r=>r[0]==='Urgent').length;
  return {headline:urgent+' urgent · '+rows.length+' open', note:'Sorted by priority, then local clock time. Use a separate sheet for each date. Escalate emergencies directly.',
    cols:['Priority','Due','Team','Action'],rows,
    text:[clean(title,'shift'),'',...rows.map(([p,d,o,t])=>'[ ] '+p+' · '+d+' · '+o+' — '+t),'','Received by __________________   Time ________'].join('\n'),
    filename:'handover.txt'};
}

function numberIn(value, max, label, integer=false) {
  if (!(integer?/^\d+$/:/^\d+(?:\.\d{1,3})?$/).test(String(value)) || !(Number(value)>0 && Number(value)<=max))
    throw Error('Enter a positive '+(integer?'whole ':'')+'number up to '+max+' for '+label+'.');
  return Number(value);
}
function printSize({px,py,width,height,bleed,unit,goal}) {
  const x=numberIn(px,1000000,'pixel width',true), y=numberIn(py,1000000,'pixel height',true);
  const target=numberIn(goal,9600,'target PPI',true);
  if (!['mm','in'].includes(unit)) throw Error('Choose mm or inches.');
  const factor=unit==='mm'?25.4:1;
  const edge=String(bleed).match(/^0(?:\.0{1,3})?$/)?0:numberIn(bleed,100,'bleed');
  const w=(numberIn(width,50000,'trim width')+2*edge)/factor;
  const h=(numberIn(height,50000,'trim height')+2*edge)/factor;
  const ppi=Math.min(x/w,y/h);
  const crop=Math.max(0,(1-(w*ppi/x)*(h*ppi/y))*100);
  const fmt=n=>Number(n.toFixed(3)), need=n=>Math.ceil(n*target-1e-8);
  const rows=[['Horizontal',x,fmt(w*factor),need(w),fmt(x/target*factor-2*edge)],
    ['Vertical',y,fmt(h*factor),need(h),fmt(y/target*factor-2*edge)]];
  const enough=x>=need(w)&&y>=need(h);
  return {headline:fmt(ppi)+' PPI · '+(enough?'meets target':'below target'),
    note:'Filling the sheet without stretching crops about '+crop.toFixed(1)+'% of image area. Negative maximum trim means the bleed alone exceeds the available pixels. Check your printer’s specifications.',
    cols:['Axis','Source px','With bleed ('+unit+')','Required px','Max trim ('+unit+')'],rows,filename:'print-dimensions.csv'};
}

function tag(value) {
  const normalized=clean(value,'tag',120).normalize('NFC').toLowerCase().replace(/\s+/g,'-');
  if (!/^[\p{L}\p{M}\p{N}._~-]+$/u.test(normalized)) throw Error('Use letters, numbers, spaces, dots, underscores, tildes or dashes in tags.');
  return normalized;
}
function campaigns({url,campaign,channels}) {
  let base;
  try {base=new URL(url.trim());} catch {throw Error('Enter a full https:// or http:// destination.');}
  if (!/^https?:$/.test(base.protocol) || base.username || base.password || url.length>4096 || /[\r\n\t]/.test(url))
    throw Error('Use a short HTTP(S) destination without credentials.');
  const name=tag(campaign), unique=new Set();
  if (!channels.length || channels.length>50) throw Error('Include 1–50 channels.');
  const keys=[...base.searchParams.keys()].filter(k=>/^utm_/i.test(k));
  keys.forEach(k=>base.searchParams.delete(k));
  const rows=channels.map(({source,medium,content=''})=>{
    const s=tag(source), m=tag(medium), c=content.trim()?tag(content):'';
    const dest=new URL(base);
    dest.searchParams.set('utm_source',s);
    dest.searchParams.set('utm_medium',m);
    dest.searchParams.set('utm_campaign',name);
    if (c) dest.searchParams.set('utm_content',c);
    if (unique.has(dest.href)) throw Error('Two channels produce the same URL. Change the source, medium or content.');
    unique.add(dest.href);
    return [s,m,c,dest.href];
  });
  return {headline:rows.length+' tagged '+(rows.length===1?'link':'links'), note:'Campaign “'+name+'”. '+keys.length+' previous UTM fields replaced. Other parameters and fragments retained. Avoid signed links and personal details.',
    cols:['Source','Medium','Content','URL'],rows,text:rows.map(r=>r[3]).join('\n'),filename:'campaign-links.txt'};
}

function scope({project,currency,rate,request,delay,items}) {
  if (!['AED','USD','CAD','GBP','EUR','INR'].includes(currency)) throw Error('Choose a supported currency.');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(rate) || Number(rate)<=0) throw Error('Enter a positive hourly rate with at most two decimal places.');
  if (!/^\d{1,3}$/.test(delay)) throw Error('Use 0–999 extra working days.');
  const cents=Math.round(Number(rate)*100);
  const money=n=>currency+' '+(n/100).toFixed(2);
  if (!items.length || items.length>50) throw Error('Include 1–50 extras.');
  let total=0;
  const rows=items.map(({item,hours})=>{
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(hours) || Number(hours)<=0) throw Error('Use positive hours with up to two decimal places.');
    const amount=Math.floor((Math.round(Number(hours)*100)*cents+50)/100);
    total+=amount;
    return [clean(item,'deliverable'),Number(hours),money(amount)];
  });
  const text=['Change request — '+clean(project,'project'),'',
    'The current brief covers '+clean(request,'original scope',240)+'.',
    'Here is my estimate for the additional work at '+money(cents)+' per hour.','',
    ...rows.map(([i,h,m])=>'• '+i+' · '+h+' h · '+m),'','Additional fee before tax · '+money(total),
    'Extra working days · '+Number(delay),'',
    'Please confirm the extra work, fee and schedule in writing before I begin. We can also keep the original scope and timeline.'].join('\n');
  return {headline:money(total)+' extra',note:'Estimate before taxes. Each line rounds to the nearest minor unit, halves up. Review the wording before sharing.',
    cols:['Extra','Hours','Fee'],rows,text,filename:'change-request.txt'};
}

// Extract a single complete container. Do not "repair" misleading output.
function extractJSON({response}) {
  const source=response.trim();
  const start=source.search(/[\[{]/);
  const end=Math.max(source.lastIndexOf('}'),source.lastIndexOf(']'));
  if (start<0 || end<start) throw Error('Expected one complete JSON object or array.');
  const candidate=source.slice(start,end+1);
  const prefix=source.slice(0,start), suffix=source.slice(end+1);
  if (/^[\s,:"\d.+-]*(?:true|false|null)?\s*,\s*$/.test(prefix) || /^\s*[,:\]}]/.test(suffix))
    throw Error('Found a possible fragment or extra value. Paste only one complete response.');
  if (prefix.split('\n').at(-1).trim() || suffix.split('\n')[0].trim())
    throw Error('Put the object or array on its own lines. Inline text could be a citation or an example.');
  const fences=source.match(/^[ \t]*\x60{3}/gm) || [];
  if (fences.length && (fences.length!==2 || !/(?:^|\n)[ \t]*\x60{3}(?:json)?\s*$/i.test(prefix) ||
      !/^\s*\x60{3}(?:\s|$)/.test(suffix)))
    throw Error('Keep one complete JSON code block and remove other fences.');
  try { JSON.parse(candidate); }
  catch {throw Error('Invalid or ambiguous JSON. Check commas, quotes, extra objects and missing brackets. No values were guessed.');}

  // The grammar has been validated. Scan original tokens to retain exact numeric
  // spelling, including identifiers above Number.MAX_SAFE_INTEGER.
  const lines=[], seenKeys=[];
  let line='', depth=0, count=0, previous='';
  function flush() {
    if (line) lines.push('  '.repeat(depth)+line);
    line='';
  }
  for (const [token] of candidate.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\],:]|[^\s{}\[\],:"]+/gu)) {
    if (++count>125000) throw Error('Limit the response to 125,000 JSON tokens.');
    if (token==='{' || token==='[') {
      line+=token; seenKeys.push(new Set());
      if (depth>=48) throw Error('Maximum depth is 48 levels.');
      flush(); depth++;
    } else if (token==='}' || token===']') {
      flush(); depth--; seenKeys.pop();
      if (previous==='{' || previous==='[') line=lines.pop().trimStart()+token;
      else line=token;
    } else if (token===',') {
      line+=',';flush();
    } else if (token===':') {
      const key=JSON.parse(previous), set=seenKeys.at(-1);
      if (set.has(key)) throw Error('Duplicate key in an object. Resolve it before exporting.');
      set.add(key); line+=': ';
    } else line+=token;
    previous=token;
  }
  flush();
  return {headline:'One valid JSON '+(candidate[0]==='{'?'object':'array'),
    note:(prefix || suffix ? 'Removed surrounding text. ' : '')+'Original number tokens retained. Check the values and schema before using them.',
    text:lines.join('\n')+'\n',filename:'extracted.json'};
}

const field=(name,label,placeholder='',type='text',value='')=>({name,label,placeholder,type,value});
const area=(n,l,p,accept)=>({...field(n,l,p,'textarea'),accept,wide:true});
const select=(name,label,options)=>({...field(name,label,'','select'),options});
const repeat=(name,label,fields,min=1,max=50)=>({name,label,fields,min,max});
const file=(stays)=>['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Creative Dinesh//Workroom example//EN',
  ...stays.flatMap(([a,b,id=a,rev,status])=>['BEGIN:VEVENT','UID:'+id+'@example.org',...(rev==null?[]:['SEQUENCE:'+rev]),...(status?['STATUS:'+status]:[]),'DTSTAMP:20261201T000000Z','DTSTART;VALUE=DATE:'+a,'DTEND;VALUE=DATE:'+b,'END:VEVENT']),'END:VCALENDAR',''].join('\r\n');
const mapCSV='from,to\n/menus,/dinner\n/dinner,/restaurant\n/old,/legacy\n/legacy,/old\n/book,/rooms\n/book,/stays\n/spa,/wellness';
const srt='1\n00:00:10,000 --> 00:00:12,200\nA room with a view.\n\n2\n00:05:10,000 --> 00:05:13,000\nFive minutes later…\n\n3\n00:10:10,000 --> 00:10:12,500\n¡Hasta mañana!\n';
const timing=(n,l,p)=>({...field(n,l,p),optional:n.endsWith('2')});
const tools=[
{
 id:'booking-overlap',run:'booking',title:'Booking overlap checker',group:'Hospitality',color:'#ff7544',icon:'calendar',
 summary:'Compare two iCal exports for the same property. Spot overlapping nights and plan same-day turnovers.',
 action:'Compare calendars',example:'Two stays share a night. A third starts on checkout day.',
 fields:[area('first','Calendar A','Paste a complete all-day iCalendar export.','.ics'),area('second','Calendar B','Use the same property and time period.','.ics')],
 sample:{first:file([['20270104','20270108'],['20270112','20270115']]),second:file([['20270107','20270109'],['20270115','20270118']])},
 movedExample:{first:file([['20270102','20270105','stay-17',1]]),second:file([['20270108','20270111','stay-17',2]])},
 cancelledExample:{first:file([['20270312','20270315','stay-204',1,'CONFIRMED']]),second:file([['20270312','20270315','stay-204',2,'CANCELLED']])},
 how:'Export one .ics file per booking channel. Use files, not private feed URLs. Match A1 or B2 to event order in that file, including skipped entries. Guest names never appear in the report.',
 limit:'The 4th to the 8th covers four nights. An arrival on the 8th is a turnover. An exact event ID can flag changed dates or a cancellation in only one file. A missing entry alone tells us little. Channels may change IDs. Check the original reservation before reopening dates. Use full all-day exports. This tool cannot sync calendars.',
 ref:['iCalendar event dates','https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1'],
 service:'a booking operations dashboard'
},
{
 id:'subtitle-sync',run:'subtitles',title:'SRT subtitle sync',group:'Creative',color:'#cbb7ff',icon:'subtitles',
 summary:'Move just one section after an edit, fix drift across the whole video or check overlapping captions. Download a new SRT or timing report.',
 action:'Retime subtitles',example:'Move the first line by one second and the last by three. See the middle line adjust by two.',
 fields:[area('srt','Subtitle file','Paste UTF-8 SRT text or choose a file.','.srt'),
 timing('from1','First subtitle time','00:00:10,000'),timing('to1','First spoken time','00:00:11,000'),
 timing('from2','Later subtitle (optional)','00:10:10,000'),timing('to2','Later speech (optional)','00:10:13,000')],
 reviewExample:{srt:'1\n00:00:01,000 --> 00:00:02,003\nStill raining?\n\n2\n00:00:02,000 --> 00:00:03,000\nOnly a little.',reviewOnly:true},
 sectionExample:{
   srt:['1\n00:00:04,000 --> 00:00:06,000\nLast ferry tonight.',
     '2\n00:00:09,000 --> 00:00:11,000\nTwo tickets, please.',
     '3\n00:00:22,000 --> 00:00:24,000\nLook at the lights.',
     '4\n00:00:28,000 --> 00:00:30,000\nAlmost home.',
     '5\n00:00:41,000 --> 00:00:43,000\nGood night.'].join('\n\n')+'\n',
   range:{first:3,last:4,offsetMs:2000}
 },
 sample:{srt,from1:'00:00:10,000',to1:'00:00:11,000',from2:'00:10:10,000',to2:'00:10:13,000'},
 how:'If timing jumps after a cut, choose Selected cues. Count from 1 in file order. Enter the first and last cues to move, or leave the last blank to move everything from that point on. For steady drift, use Whole file and enter two pairs of times.',
 limit:'Use Check overlaps on the original file. Two speakers can overlap on purpose. A section needs cues in time order and a clear gap on the side you move towards. Check the first and last lines by ear. No tool here can recover a missing scene.',
 service:'a media production workflow'
},
{
 id:'sku-audit',run:'inventory',title:'Duplicate SKU finder',group:'Commerce',color:'#cbdb80',icon:'barcode',
 summary:'Check a product CSV for missing SKUs, extra spaces and collisions before importing your catalogue.',
 action:'Check SKUs',example:'Catch a case mismatch, an empty value and an extra space while preserving leading zeros.',
 fields:[area('csv','Catalogue CSV','Name,Variant SKU\nClassic,001A\nMini,001a','.csv'),{...field('column','SKU header (optional)','Auto-detect SKU or Variant SKU'),optional:true,wide:true}],
 sample:{csv:'Name,Variant SKU\n"Oil, 500 ml",001A\nRefill," 001a "\nGift box,\nSampler,1A',column:''},
 how:'Use a UTF-8, comma-delimited export with a header row. Enter a custom SKU header for other formats. The report lists original line numbers, even when a quoted product name spans two lines.',
 limit:'The comparison ignores letter case and outside spaces. Related variants and image-only rows may be intentional. Review collisions before editing. When opening a CSV in a spreadsheet, import SKU values as text so leading zeros survive.',
 service:'a catalogue import workflow'
},
{
 id:'redirect-map',run:'redirects',title:'Redirect map checker',group:'Web & AI',color:'#97ceff',icon:'turn',
 summary:'Find redirect chains, loops and conflicting targets in a migration spreadsheet before launch.',
 action:'Check redirects',example:'Trace a two-hop chain, a loop and a conflicting rule, all without requesting a URL.',
 fields:[area('csv','Redirect CSV','from,to\n/old,/new\n/new,/latest','.csv')],
 sample:{csv:mapCSV},
 how:'Use two columns named from and to. Enter root-relative paths from one host, such as /shop and /store. Review the suggested final path and test it on your staging site.',
 limit:'The check follows exact paths, including case and trailing slashes. It cannot verify HTTP status, page content, pattern rules, parameters or targets outside the supplied map. A blank suggestion means the route is unsafe to flatten.',
 ref:['Google’s site migration guide','https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes'],
 service:'a website migration'
},
{
 id:'json-extract',run:'extractJSON',title:'AI JSON extractor',group:'Web & AI',color:'#ffb9ce',icon:'braces',
 summary:'Pull a single JSON object or array out of an AI reply. Keep long identifiers and reject duplicate keys.',
 action:'Extract JSON',example:'Unwrap a Markdown response with an integer too large for exact conversion to a JavaScript number.',
 fields:[area('response','Model response','Paste a complete object or array, optionally surrounded by prose or a Markdown fence.','.txt,.json,.md')],
 sample:{response:'Here is your data.\n\x60\x60\x60json\n{"order":9007199254740993,"items":["label","box"],"approved":false}\n\x60\x60\x60'},
 how:'Put the object or array on its own lines. The tool selects from the first opening brace or bracket to the last closing one, checks JSON syntax, and scans original tokens to preserve number spelling. Duplicate property names in an object stop the export.',
 limit:'The extractor can mistake a standalone example or a bracketed reference for the intended data. Extra brackets in prose can block a valid result. Check the preview and validate your schema. Syntax cannot prove meaning or truth.',
 ref:['JSON object names in RFC 8259','https://www.rfc-editor.org/rfc/rfc8259#section-4'],
 service:'a structured AI import'
},
{
 id:'shift-handover',run:'handover',title:'Hotel shift handover',group:'Hospitality',color:'#ffcf5b',icon:'bell',
 summary:'Turn open front desk tasks into a prioritised, printable handover with a team, deadline and next action.',
 action:'Build handover',example:'Turn three loose notes into a handover for reception, housekeeping and maintenance.',
 fields:[{...field('title','Shift and date','Front desk · 4 Jan · AM'),wide:true},repeat('tasks','Task',[select('priority','Priority',['Urgent','Today','Watch']),field('due','Due','', 'time'),field('owner','Department','Front desk'),field('task','Next action','Check lobby signage')])],
 sample:{title:'Front desk · 4 Jan · AM',tasks:[{priority:'Today',due:'10:30',owner:'Housekeeping',task:'Confirm linen delivery'},{priority:'Urgent',due:'08:30',owner:'Maintenance',task:'Inspect lobby door sensor'},{priority:'Watch',due:'11:00',owner:'Front desk',task:'Check conference signage'}]},
 how:'Use one local date per sheet. Give each task a responsible department, select a priority and enter the next action. Print the sorted list or copy the text into your approved log.',
 limit:'Keep guest names, room numbers, payment information and medical details out of the sheet. This is a handover draft. It cannot notify staff or replace an emergency procedure. Clear it on shared devices.',
 service:'a hotel operations portal'
},
{
 id:'meeting-overlap',run:'meeting',title:'Meeting time finder',group:'Teams',color:'#cbb7ff',icon:'clock',
 summary:'Find meeting slots that fit local hours across Dubai, London, New York, Toronto or any supported time zone.',
 action:'Find times',example:'Compare a 30-minute meeting across four cities in July. Try January to see the difference.',
 fields:[field('date','Date in first city','','date'),field('duration','Length (minutes)','30','number','30'),
 repeat('people','Location',[field('zone','Time zone','Asia/Dubai','zone'),field('start','Start','','time','09:00'),field('end','End','','time','18:00')],2,8)],
 sample:{date:'2027-07-15',duration:'30',people:['Asia/Dubai','Europe/London','America/New_York','America/Toronto'].map(zone=>({zone,start:'09:00',end:'18:00'}))},
 how:'Pick a date in the first location. Add two to eight IANA city zones and their local windows. An end earlier than the start means an overnight shift. Times are in the 24-hour clock.',
 limit:'The tool checks every elapsed minute in each slot, with possible starts every 15 minutes in UTC. It uses your browser’s time zone data. Local days can differ. Weekends, holidays and calendar events are not checked.',
 ref:['Time zones in Intl.DateTimeFormat','https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat'],
 service:'a team scheduling tool'
},
{
 id:'print-size',run:'printSize',title:'Print size & PPI',group:'Creative',color:'#97ceff',icon:'crop',
 summary:'Check whether an image has enough pixels for your print size, including bleed and cropping.',
 action:'Calculate print size',example:'Check how a 3000 × 2000 photo fits a square label with 3 mm of bleed on every edge.',
 fields:[field('px','Image width (px)','3000','number'),field('py','Image height (px)','2000','number'),field('width','Trim width','100','number'),field('height','Trim height','100','number'),select('unit','Trim and bleed units',['mm','in']),field('bleed','Bleed per edge','3','number','0'),field('goal','Target PPI','300','number','300')],
 sample:{px:'3000',py:'2000',width:'100',height:'100',unit:'mm',bleed:'3',goal:'300'},
 how:'Use the actual raster dimensions and your printer’s requested resolution. Enter the finished size, then the bleed on one edge. The calculator adds that bleed twice to each axis.',
 limit:'The result assumes a centre crop that fills the sheet without stretching. Effective PPI is the lower of the two pixel-to-inch ratios. A higher resolution tag cannot add missing detail. Confirm colour, margins and sharpness on a proof.',
 ref:['Adobe’s print resolution guide','https://helpx.adobe.com/photoshop/using/image-size-resolution.html'],
 service:'print and packaging design'
},
{
 id:'utm-builder',run:'campaigns',title:'Bulk UTM builder',group:'Commerce',color:'#ff7544',icon:'links',
 summary:'Create a consistent set of campaign URLs for email, social posts and partner links in one go.',
 action:'Build links',example:'Create email and partner URLs while keeping an existing language parameter and section link.',
 fields:[{...field('url','Destination URL','https://example.org/shop','url'),wide:true},{...field('campaign','Campaign name','Winter launch'),wide:true},
 repeat('channels','Channel',[field('source','Source','newsletter'),field('medium','Medium','email'),{...field('content','Content (optional)','header'),optional:true}])],
 sample:{url:'https://example.org/shop?lang=en#gift',campaign:'Winter launch',channels:[{source:'Newsletter',medium:'Email',content:'Hero'},{source:'Travel Guide',medium:'Referral',content:'Footer'}]},
 how:'Supply the final destination once. Enter a source and medium for each placement. Add content to distinguish different links in the same message. The tool lowercases tags and replaces spaces with hyphens.',
 limit:'All existing utm_ parameters are replaced. Other parameters may be re-encoded. Avoid signed URLs, internal navigation and personal information. Verify that the naming convention matches your reports before sharing.',
 ref:['Google Analytics campaign conventions','https://support.google.com/analytics/answer/10917952?hl=en'],
 service:'a campaign landing page'
},
{
 id:'scope-change',run:'scope',title:'Change request writer',group:'Teams',color:'#cbdb80',icon:'edit',
 summary:'Price extra revision requests and draft a clear note for your client to approve before work starts.',
 action:'Draft request',example:'Price an extra layout and a second export at one hourly rate with a two-day extension.',
 fields:[{...field('project','Project','Spring menu'),wide:true},{...field('request','Original scope','one printed menu'),wide:true},select('currency','Currency',['AED','USD','CAD','GBP','EUR','INR']),field('rate','Hourly rate','150','number'),field('delay','Extra working days','2','number','0'),repeat('items','Extra',[field('item','Deliverable','Second layout'),field('hours','Hours','1.5','number')])],
 sample:{project:'Spring menu',request:'one printed menu',currency:'AED',rate:'150',delay:'2',items:[{item:'Digital menu layout',hours:'2.5'},{item:'Additional export',hours:'0.5'}]},
 how:'Describe the original deliverable, then list only additional work. Use decimal hours, for example 1.5 for 90 minutes. Enter any extra working days and review the resulting message.',
 limit:'One currency and rate per request. Fees are calculated before tax. Review your existing agreement and obtain approval separately. No message is sent from this page.',
 service:'a client approval portal'
},
{
 id:'csv-locator',run:'locateCSV',title:'CSV error locator',group:'Web & AI',color:'#ffcf5b',icon:'barcode',
 summary:'Find a broken quote or an extra comma. See the file line, column, record, data row and field together.',
 action:'Find CSV errors',example:'Two warnings point to different columns on the same line. See how a header changes the row count.',
 fields:[area('csv','CSV or tab-separated text','Paste the original text here.','.csv,.tsv,.txt'),select('delimiter','Separator',['Comma','Semicolon','Tab']),select('header','Does the first row contain names?',['Yes','No'])],
 sample:{csv:'a,b,c\n4,"5"5",6,7\n7,8,9',delimiter:'Comma',header:'Yes'},
 how:'Use the same separator as your export. Count from one. Line and column locate the character in the text. Record counts rows including the header. Data row leaves out the header. A quoted line break can make a record span several lines.',
 limit:'The first record sets the width. An extra field is marked at the separator before it. A short record is marked at its end. After an ambiguous quote, counts can be tentative. Blank lines count. Columns count Unicode code points in the loaded text. Review a copy before editing.',
 service:'a safer file import'
},
{
 id:'headerless-csv',run:'mapCSVColumns',title:'CSV without headers',group:'Web & AI',color:'#cbdb80',icon:'braces',
 summary:'Give your CSV column names and download JSON without losing the first record or leading zeros.',
 action:'Build JSON',example:'Keep both product codes, a comma in a size and a line break inside a quoted description.',
 fields:[area('names','Column names, one per line','code\nlabel'),area('csv','Data without a header row','001,"Blue, XL"','.csv,.txt')],
 sample:{names:'code\nlabel',csv:'001,"Blue, XL"\n002,"green\nfolded"'},
 how:'Enter one unique name per column, in order. Paste only the data rows. The first value is matched to the first name. Check the first and last objects against your original file before using the JSON.',
 limit:'Use comma-separated UTF-8 text with consistent row widths. All values stay strings. Empty lines are skipped. Line endings become LF. A malformed row stops the conversion. Keep a copy of your source.',
 service:'a catalogue converter'
}
];

const pick=(s,root=document)=>root.querySelector(s);
const all=(s,root=document)=>[...root.querySelectorAll(s)];
const element=(type,value)=>{const node=document.createElement(type);node.textContent=value;return node;};
const directory=pick('#directory');
if (directory) {
  const filters=all('[data-filter]'), search=pick('#search');
  function filter() {
    const selected=pick('[aria-pressed=true]').dataset.filter;
    const query=search.value.toLowerCase().trim();
    let count=0;
    for (const card of all('[data-group]')) {
      const match=(!selected || selected===card.dataset.group) && card.textContent.toLowerCase().includes(query);
      card.hidden=!match;
      if (match) count++;
    }
    pick('#count').textContent=count+' '+(count===1?'tool':'tools');
    pick('#empty').hidden=count>0;
  }
  for (const f of filters) f.addEventListener('click',()=>{
    for (const other of filters) other.setAttribute('aria-pressed',String(other===f));
    filter();
  });
  search.addEventListener('input',filter);
  pick('#reset').onclick=()=>{search.value='';filters[0].click();search.focus();};
  filter();
}

const form=pick('#inputs');
if (form) {
  const config=tools.find(t=>t.id===form.dataset.tool);
  const compute={booking,subtitles,inventory,redirects,extractJSON,handover,meeting,printSize,campaigns,scope,locateCSV,mapCSVColumns}[config.run];
  const status=pick('#status'), empty=pick('#before'), output=pick('#after'), actions=pick('#actions');
  const feedback=pick('#feedback'), table=pick('#table'), raw=pick('#result');
  const limit=2*1024*1024;
  const section=pick('#cue-range');
  let loadedSrt=null, cueTimes=null;
  // Browser selections use UTF-16 offsets in the textarea, including its LF newlines.
  function findBlocks(){
    if(cueTimes)return cueTimes;
    const input=pick('#srt').value;
    cueTimes=[];
    if(input.length>limit)return cueTimes;
    let current;
    for(let start=0;start<input.length;){
      const next=input.indexOf('\n',start),end=next===-1?input.length:next;
      const line=input.slice(start,end).trim();
      if(!line)current=null;
      else{
        if(!current){
          current={start};
          cueTimes.push(current);
        }
        current.end=end;
        current.time??=/^(\d{1,3}:\d\d:\d\d(?:[.,]\d{1,3})?)\s+-->/.exec(line)?.[1];
      }
      start=end+1;
    }
    return cueTimes;
  }
  function describeSection(){
    if(!section || section.disabled)return;
    const field=name=>form.elements.namedItem('cue-'+name);
    const prev=pick('#cue-preview');
    const blocks=findBlocks();
    const first=field('first').valueAsNumber,last=field('last').value===''?blocks.length:field('last').valueAsNumber;
    const span=blocks[first-1]?.time && blocks[last-1]?.time && last>=first ?
      ' Cue '+first+' starts at '+blocks[first-1].time+'.'+(last>first?' Cue '+last+' starts at '+blocks[last-1].time+'.':''):'';
    prev.textContent=blocks.length?blocks.length+(blocks.length===1?' block found.':' blocks found.')+span:'';
  }
  function switchMode(){
    const active=pick('[name=cue-mode]:checked').value==='range';
    section.disabled=section.hidden=!active;
    for(const name of ['from1','to1','from2','to2']){
      const el=form.elements.namedItem(name);
      el.disabled=el.closest('.field').hidden=active;
    }
    pick('.submit button',form).textContent=active?'Move selected cues →':config.action+' →';
    describeSection();
  }
  function selectedInputs(){
    const get=name=>form.elements.namedItem('cue-'+name).value.trim();
    const time=get('seconds').replace(',','.');
    if(!/^(?:\d{1,7}(?:\.\d{1,3})?|\.\d{1,3})$/.test(time) || !Number(time))
      throw Error('Enter a positive time in seconds, such as 2 or 0.750. Choose Earlier or Later separately.');
    const offsetMs=Math.round(Number(time)*1000)*(get('direction')==='earlier'?-1:1);
    const range={first:Number(get('first')),offsetMs};
    if(get('last'))range.last=Number(get('last'));
    const text=pick('#srt').value;
    if(text.length>limit)throw Error('Use up to 2 million characters in each input.');
    // Textareas normalise newlines. Use the original upload until the text is edited.
    return {srt:loadedSrt && loadedSrt.visible===text?loadedSrt.raw:text,range};
  }
  const zones=pick('#zones');
  if (zones) {
    for (const name of new Set(['UTC','Asia/Dubai','Europe/London','America/New_York','America/Toronto',...(Intl.supportedValuesOf?.('timeZone')||[])])) {
      zones.append(new Option(name,name));
    }
  }
  function invalidate() {
    all('.cue-plot',output).forEach(plot=>plot.remove());
    status.textContent='';feedback.textContent='';
    output.hidden=true;empty.hidden=false;table.replaceChildren();raw.value='';actions.replaceChildren();
    pick('#sheet').textContent='';
  }
  function inputField(field,value,container) {
    const node=pick('[name="'+field.name+'"]',container);
    node.token=(node.token||0)+1;
    node.value=value??field.value??field.options?.[0]??'';
  }
  function addRow(field,value,focus=false) {
    const group=pick('#'+field.name), list=pick('.repeat',group);
    const row=pick('template',group).content.firstElementChild.cloneNode(true);
    for (const child of field.fields) inputField(child,value?.[child.name],row);
    list.append(row);
    const add=pick('.add',group);
    function refresh() {
      const rows=all('.entry',list);
      rows.forEach((item,i)=>{
        const title=field.label+' '+(i+1);
        pick('legend',item).textContent=title;
        const del=pick('.remove',item);
        del.setAttribute('aria-label','Remove '+title);
        del.disabled=rows.length<=field.min;
      });
      add.disabled=rows.length>=field.max;
    }
    pick('.remove',row).onclick=()=>{
      row.remove();refresh();invalidate();add.focus();
    };
    refresh();
    if (focus) pick('input,select',row).focus();
  }
  function setValues(data={}) {
    invalidate();
    for (const field of config.fields) {
      if (field.fields) {
        const group=pick('#'+field.name);
        pick('.repeat',group).replaceChildren();
        pick('.add',group).onclick=()=>{invalidate();addRow(field,{},true);};
        for (const item of data[field.name]??Array.from({length:field.min},()=>({}))) addRow(field,item);
      } else inputField(field,data[field.name],form);
    }
    for (const file of all('input[type=file]')) file.value='';
    if(section){
      loadedSrt=cueTimes=null;
      const range=data.range;
      form.elements.namedItem('cue-mode').value=range?'range':'all';
      form.elements.namedItem('cue-first').value=range?.first??'';
      form.elements.namedItem('cue-last').value=range?.last??'';
      form.elements.namedItem('cue-direction').value=range?.offsetMs<0?'earlier':'later';
      form.elements.namedItem('cue-seconds').value=range?Math.abs(range.offsetMs)/1000:'';
      switchMode();
    }
  }
  function readInputs() {
    const get=(fields,root)=>Object.fromEntries(fields.map(f=>{
      if (f.fields) return [f.name,all('#'+f.name+' .entry').map(row=>get(f.fields,row))];
      const value=pick('[name="'+f.name+'"]',root).value;
      if (value.length>limit) throw Error('Use up to 2 million characters in each input.');
      return [f.name,value];
    }));
    return get(config.fields,form);
  }

  form.oninput=e=>{
    if(e.target.type==='file')return;
    e.target.token=(e.target.token||0)+1;invalidate();
    if(!section)return;
    if(e.target.name==='srt')loadedSrt=cueTimes=null;
    if(e.target.name==='cue-mode')switchMode();
    else describeSection();
  };
  for (const file of all('input[type=file]')) {
    file.onchange=async()=>{
      const selected=file.files[0];
      if (!selected) return;
      invalidate();
      const area=pick('#'+file.dataset.for);
      const token=(area.token||0)+1;
      area.token=token;area.value='';
      if(section){loadedSrt=cueTimes=null;describeSection();}
      file.value='';
      try {
        if (selected.size>limit) throw Error('Choose a UTF-8 file of 2 MiB or less.');
        const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:!!section}).decode(await selected.arrayBuffer());
        if (text.includes('\u0000')) throw Error('That file does not look like plain text.');
        if (area.token===token) {
          area.value=section?text.replace(/^\uFEFF/,''):text;
          if(section){loadedSrt={raw:text,visible:area.value};cueTimes=null;describeSection();}
          invalidate();
          status.textContent='Loaded '+selected.name+'. Check the input and run the tool.';
        }
      } catch (err) {
        if (area.token===token) status.textContent=err instanceof TypeError?'Choose a plain UTF-8 text file.':err.message;
      }
    };
  }
  function action(title,handler,primary=false) {
    const button=element('button',title);button.type='button';button.onclick=handler;
    button.className=primary?'solid':'outline';actions.append(button);
  }
  function save(text,name) {
    const ext=name.split('.').pop();
    const mime=({csv:'text/csv',json:'application/json'})[ext]||'text/plain';
    const href=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
    const link=document.createElement('a');
    link.href=href;link.download=name;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
    feedback.textContent='Download requested · '+name;
  }
  function drawOverlap([left,right]) {
    const start=right.start,end=Math.min(left.end,right.end),duration=end-start;
    const from=Math.max(0,start-duration),until=end+duration;
    const x=t=>Math.max(0,Math.min(420,420*(t-from)/(until-from)));
    const figure=document.createElement('figure');figure.className='cue-plot';
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 420 86');svg.setAttribute('aria-hidden','true');
    function bar(a,b,y,height,fill){
      const rect=document.createElementNS(svg.namespaceURI,'rect');
      for(const [k,v] of Object.entries({x:x(a),y,width:x(b)-x(a),height,fill}))rect.setAttribute(k,v);
      svg.append(rect);
    }
    bar(from,until,9,28,'#f1f0eb');bar(from,until,49,28,'#f1f0eb');
    bar(left.start,left.end,9,28,'#151513');bar(right.start,right.end,49,28,'#151513');
    bar(start,end,0,86,'#ffdfcc');
    bar(start,end,9,28,'#ff5728');bar(start,end,49,28,'#ff5728');
    figure.append(element('figcaption','Cues '+left.number+' and '+right.number+' · '+duration+' ms together'),svg,
      element('small','Zoomed in · '+(until-from)+' ms window. Shared time in orange, from '+stamp(start)+' to '+stamp(end)+'.'));
    table.before(figure);
  }
  function drawStays(stays) {
    const from=Math.min(...stays.map(s=>s.start)),until=Math.max(...stays.map(s=>s.end));
    const figure=document.createElement('figure');figure.className='cue-plot stay-plot';
    figure.append(element('figcaption','One calendar ID, two date ranges'));
    for (const [index,stay] of stays.entries()) {
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 '+(until-from)+' 1');
      svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
      const bar=document.createElementNS(svg.namespaceURI,'rect');
      bar.setAttribute('x',stay.start-from);bar.setAttribute('width',stay.end-stay.start);
      bar.setAttribute('height',1);bar.setAttribute('fill',index?'#df470b':'#151513');
      svg.append(bar);
      figure.append(element('small',stay.label),svg);
    }
    table.before(figure);
  }
  function drawCancellation({activeFile,start,end,revisions},row) {
    const panel=element('figure','');
    panel.className='cue-plot check-cancellation';
    const date=iso=>new Date(iso+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
    panel.append(element('figcaption','Active stay · '+date(start)+' to '+date(end)));
    for(const [i,file] of ['A','B'].entries()){
      const block=element('div','');
      const active=file===activeFile;
      block.className=active?'active-stay':'cancelled-stay';
      const revision=revisions[i]===null?'':' · revision '+revisions[i];
      block.append(element('small',row[i+1]+revision),element('strong',active?'Active':'Cancelled'));
      panel.append(block);
    }
    table.before(panel);
  }
  function drawSection({first,last,total},rows){
    const figure=element('figure','');figure.className='cue-plot';
    const strip=element('div','');strip.className='cue-sections';
    for(const [left,right,label] of [[1,first-1,'Kept'],[first,last,'Moved'],[last+1,total,'Kept']]){
      if(right<left)continue;
      const block=element('span',label);
      if(label==='Moved')block.className='moved';
      block.prepend(element('b',left===right?left:left+'–'+right));
      strip.append(block);
    }
    figure.append(element('figcaption','Cues in file order'),strip,
      element('small','Cue '+first+' now starts at '+rows[0][2]+'. All durations stay the same.'));
    table.before(figure);
  }
  function display({headline,note,rows,cols,text,filename,first,overlaps,comparison,cancellationCount=0,firstCancellation,selection},focus=true) {
    const csv=cols?toCSV([cols,...rows]):null;
    const value=text??csv;
    if(selection)drawSection(selection,rows);
    if(first||overlaps?.first)drawOverlap(first||overlaps.first);
    if(comparison)drawStays(comparison);
    if (firstCancellation && rows.length===1) {
      drawCancellation(firstCancellation,rows[0]);
    } else if (rows?.length) {
      const grid=document.createElement('table');
      // Keep the CSV's date columns separate. Give the warning room on screen.
      if(config.id==='booking-overlap' && cols.length===7){
        grid.className='stay-check';
        cols=['Stays','Shared nights','Calendar check'];
        rows=rows.map(([kind,a,b,from,to,nights,warning])=>[a+' + '+b,
          kind==='Cancellation check'?'0 · Check status':nights+' · '+kind+(from?'\n'+(from===to?from:from+' to '+to):''),warning||'No matching ID']);
      }
      const group=grid.createTHead().insertRow();
      for (const label of cols) group.append(element('th',label));
      const body=grid.createTBody();
      for (const cells of rows.slice(0,100)) {
        const row=body.insertRow();
        if (body.rows.length<=cancellationCount) row.className='check-cancellation';
        cells.forEach((value,i)=>{const cell=row.insertCell();cell.dataset.label=cols[i];cell.textContent=String(value);});
      }
      table.append(grid);
      if (rows.length>100) table.append(element('p','First 100 rows shown. Download all '+rows.length+' rows below.'));
    }
    pick('#headline').textContent=headline;
    pick('#note').textContent=note;
    raw.hidden=!text || filename.endsWith('.srt');
    raw.value=value;
    pick('#sheet').textContent=text??'';
    action('Download '+filename.split('.').pop().toUpperCase(),()=>save(value,filename),true);
    if(overlaps?.total)action('Overlap CSV',()=>save(toCSV([overlaps.cols,...overlaps.rows]),'subtitle-overlaps.csv'));
    if (text && csv) action(overlaps?.total?'All timings CSV':'Save CSV',()=>save(csv,filename.replace(/\.[^.]+$/,'.csv')));
    action('Copy',async()=>{
      try {await navigator.clipboard.writeText(value);feedback.textContent='Copied to clipboard.';}
      catch {raw.hidden=false;raw.focus();raw.select();feedback.textContent='Text selected. Press ⌘C or Ctrl+C.';}
    });
    if (config.id==='shift-handover' || config.id==='scope-change') action('Print',()=>window.print());
    output.hidden=false;empty.hidden=true;
    if(!focus)return;
    pick('#headline').focus({preventScroll:true});
    if (matchMedia('(max-width: 850px)').matches || output.getBoundingClientRect().top<0) output.scrollIntoView({block:'start'});
  }
  function run(sample=false,reviewOnly=false,focus=true) {
    invalidate();
    if (!(reviewOnly?pick('[name=srt]',form):form).reportValidity()) return;
    try {
      const inputs=section && !section.disabled && !reviewOnly?selectedInputs():readInputs();
      if(reviewOnly)inputs.reviewOnly=true;
      display(compute(inputs),focus);
      status.textContent=sample?'Sample loaded. Edit any field to try your own data.':'Done. Your results are ready.';
    } catch(err) {status.textContent=err.message;status.focus();}
  }
  form.onsubmit=e=>{e.preventDefault();run();};
  setValues();
  const practice=pick('#try-check');
  if(practice){
    practice.hidden=false;
    const copy = pick('#copy-command');
    const code = pick('#check-command');
    const commandStatus = pick('#command-status');
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        copy.textContent = 'Copied';
        commandStatus.textContent = 'Command copied.';
      } catch {
        window.getSelection().selectAllChildren(code);
        copy.textContent = 'Select Copy on your device';
        commandStatus.textContent = 'Command selected. Choose Copy on your device.';
      }
    });
    copy.addEventListener('blur', () => { copy.textContent = 'Copy command'; });
    // The URL selects the built-in case. Values never come from the query string.
    if(new URLSearchParams(location.search).get('example')==='check'){
      setValues(JSON.parse(practice.dataset.case));
      run(true,false,false);
    }
  }
  if(config.id==='booking-overlap'){
    for (const name of ['moved','cancelled']) {
      const example=focus=>{setValues(config[name+'Example']);run(true,false,focus);};
      const button=pick('#try-'+name);
      if (button) button.onclick=()=>example(true);
      if(new URLSearchParams(location.search).get('example')===name)example(false);
    }
  }
  if(config.id==='subtitle-sync'){
    pick('#mark-cues').onclick=()=>{
      const box=pick('#srt'),blocks=findBlocks();
      const selected=box.value.slice(box.selectionStart,box.selectionEnd);
      const start=box.selectionEnd-selected.trimStart().length;
      const end=box.selectionStart+selected.trimEnd().length;
      const left=blocks.findIndex(c=>c.end>start && c.start<end);
      invalidate();
      if(start>=end || left<0){
        pick('#cue-preview').textContent='Highlight dialogue in the subtitle file first.';
        box.focus();return;
      }
      let right=left;
      while(right+1<blocks.length && blocks[right+1].start<end)right++;
      form.elements.namedItem('cue-first').value=left+1;
      form.elements.namedItem('cue-last').value=right+1;
      describeSection();
    };
    pick('#check-overlaps').onclick=()=>run(false,true);
    const afterBreak=focus=>{
      setValues(config.sectionExample);
      // Put the two affected lines in view in the five-cue sample.
      const box=pick('#srt');
      box.scrollTop=(box.scrollHeight-box.clientHeight)*2/3;
      run(true,false,focus);
    };
    pick('#try-section').onclick=()=>afterBreak(true);
    if(new URLSearchParams(location.search).get('example')==='section')afterBreak(false);
    const example=focus=>{
      setValues(config.reviewExample);
      run(true,true,focus);
    };
    pick('#try-overlaps').onclick=()=>example(true);
    if(new URLSearchParams(location.search).get('example')==='overlap')example(false);
  }
  for (const button of all('[data-example]')) button.onclick=()=>{setValues(config.sample);run(true);};
  pick('#clear').onclick=()=>{setValues();pick('textarea,input:not([type=file]),select',form).focus();};
}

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
