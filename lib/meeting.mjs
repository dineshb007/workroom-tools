function clockMinutes(time) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('Use a 24-hour time such as 09:00.');
  return Number(time.slice(0,2))*60+Number(time.slice(3));
}
export function meeting({date, duration, people}) {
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
