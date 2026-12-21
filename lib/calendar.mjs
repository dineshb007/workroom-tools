const dayMs = 86400000;
function parseDay(value) {
  const iso = value.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  const millis = Date.parse(iso + 'T00:00:00Z');
  if (!Number.isFinite(millis) || new Date(millis).toISOString().slice(0,10) !== iso)
    throw Error('Use complete, valid dates such as 2027-01-14. Timed events are not supported.');
  return millis / dayMs;
}
const isoDay = day => new Date(day * dayMs).toISOString().slice(0,10);

export function readCalendar(input, ids) {
  const stays = [];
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
      } else {
        if (['RRULE','RDATE','EXDATE','EXRULE','RECURRENCE-ID','DURATION'].some(k=>k in event))
          throw Error('Repeating events, exceptions and DURATION are unsupported. Export individual all-day stays.');
        if (!event.DTSTART) throw Error('A stay has no start date.');
        const start = parseDay(event.DTSTART);
        const end = 'DTEND' in event ? parseDay(event.DTEND) : start + 1;
        if (end <= start) throw Error('A departure must be later than its arrival.');
        const stay = {start, end, number:records};
        // Compare opaque, case-sensitive IDs across these two files only.
        if (ids && event.UID?.trim()) {
          if (!ids.has(event.UID)) ids.set(event.UID, ids.size + 1);
          stay.key = ids.get(event.UID);
          if (/^\+?\d+$/.test(event.SEQUENCE) && Number(event.SEQUENCE) <= 2147483647)
            stay.sequence = Number(event.SEQUENCE);
        }
        stays.push(stay);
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
  return {stays, skipped};
}

export function booking({first, second}) {
  const ids = new Map();
  const a = readCalendar(first, ids), b = readCalendar(second, ids);
  const rows = [], flags = [];
  const range = stay => isoDay(stay.start)+' to '+isoDay(stay.end)+
    (stay.sequence == null ? '' : ' (revision '+stay.sequence+')');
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
  const cols = ['Review','File A','File B','From','Until (exclusive)','Nights'];
  if (flags.length) {
    cols.push('Calendar check');
    for (const row of rows) row.push('');
    for (const [index,message] of flags) rows[index][6] = message;
  }
  const priority = row => !row[6] ? 0 : row[0] === 'Same dates' ? 1 : 2;
  rows.sort((x,y)=>priority(y)-priority(x) || x[3].localeCompare(y[3]) || y[5]-x[5]);
  return {
    headline: matches+' overlapping '+(matches===1?'pair':'pairs')+' · '+turns+(turns===1?' turnover':' turnovers')+
      (differences?' · '+differences+(differences===1?' date mismatch':' date mismatches'):''),
    note: (differences?'The same calendar ID appears with different dates. Check both stays before changing availability. ':'')+
      a.stays.length+' × '+b.stays.length+' active stays compared. '+(a.skipped+b.skipped)+' cancelled or transparent events skipped. '+
      (differences?'Only nights shared by both stays count here.':'Same dates may be a mirrored stay. Check both systems before acting.'),
    cols, rows, comparison, filename:'stay-review.csv'
  };
}
