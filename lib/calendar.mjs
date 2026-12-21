const dayMs = 86400000;
function parseDay(value) {
  const iso = value.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  const millis = Date.parse(iso + 'T00:00:00Z');
  if (!Number.isFinite(millis) || new Date(millis).toISOString().slice(0,10) !== iso)
    throw Error('Use complete, valid dates such as 2027-01-14. Timed events are not supported.');
  return millis / dayMs;
}
const isoDay = day => new Date(day * dayMs).toISOString().slice(0,10);

export function readCalendar(input) {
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
        stays.push({start, end, number:records});
        if (stays.length > 2000) throw Error('Limit each file to 2,000 active stays.');
      }
      event = null;
    } else if (event && name === 'BEGIN' && value === 'VALARM') alarm = true;
    else if (event && name === 'END' && value === 'VALARM') alarm = false;
    else if (event && !alarm && ['DTSTART','DTEND','STATUS','TRANSP','RRULE','RDATE','EXDATE','EXRULE','RECURRENCE-ID','DURATION'].includes(name)) {
      if (name in event) throw Error('A calendar event repeats a date or rule. Check the export.');
      if (/^DT(START|END)$/.test(name) && (!/^\d{8}$/.test(value) || /;VALUE=DATE-TIME/.test(property)))
        throw Error('Only all-day bookings are supported. Timed bookings need timezone-aware review.');
      event[name] = value;
    }
  }
  if (event || !ended) throw Error('Use a complete .ics file with BEGIN:VCALENDAR and END:VCALENDAR.');
  return {stays, skipped};
}

export function booking({first, second}) {
  const a = readCalendar(first), b = readCalendar(second);
  const rows = [];
  let matches = 0, turns = 0;
  for (const left of a.stays) for (const right of b.stays) {
    const start = Math.max(left.start, right.start), end = Math.min(left.end, right.end);
    if (end < start) continue;
    if (rows.length >= 10000) throw Error('More than 10,000 pairs. Split the exports into smaller periods.');
    const same = left.start === right.start && left.end === right.end;
    if (end === start) turns++; else matches++;
    rows.push([end === start ? 'Turnover' : same ? 'Same dates' : 'Overlap',
      'A'+left.number, 'B'+right.number, isoDay(start), isoDay(end), end-start]);
  }
  rows.sort((x,y)=>x[3].localeCompare(y[3]) || y[5]-x[5]);
  return {
    headline: matches+' overlapping '+(matches===1?'pair':'pairs')+' · '+turns+(turns===1?' turnover':' turnovers'),
    note: a.stays.length+' × '+b.stays.length+' active stays compared. '+(a.skipped+b.skipped)+' cancelled or transparent events skipped. Same dates may be a mirrored stay. Check both systems before acting.',
    cols:['Review','File A','File B','From','Until (exclusive)','Nights'], rows, filename:'stay-review.csv'
  };
}
