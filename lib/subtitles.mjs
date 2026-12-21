function timestamp(t) {
  const m = /^(\d{1,3}):([0-5]\d):([0-5]\d)(?:[.,](\d{1,3}))?$/.exec(t.trim());
  if (!m) throw Error('Use timestamps like 00:03:14,250. Minutes and seconds must be 00–59.');
  return ((Number(m[1])*60+Number(m[2]))*60+Number(m[3]))*1000+Number((m[4]||'').padEnd(3,'0'));
}
function stamp(ms) {
  const pad = n=>String(n).padStart(2,'0');
  return [Math.floor(ms/3600000), Math.floor(ms/60000)%60, Math.floor(ms/1000)%60].map(pad).join(':')+','+String(ms%1000).padStart(3,'0');
}
export function subtitles({srt, from1, to1, from2='', to2=''}) {
  const x=timestamp(from1), y=timestamp(to1);
  let scale=1;
  if (from2.trim() || to2.trim()) {
    if (!from2.trim() || !to2.trim()) throw Error('Complete both second timestamps or leave both empty for a constant shift.');
    const x2=timestamp(from2), y2=timestamp(to2);
    if (x2<=x || y2<=y) throw Error('The second pair must be later than the first in both columns.');
    scale=(y2-y)/(x2-x);
  }
  const move=ms=>Math.round(y+(ms-x)*scale);
  const rows=[];
  const edited=srt.trim().replace(/\r\n?/g,'\n').split(/\n[ \t]*\n+/).map((block,i)=>{
    const lines=block.split('\n');
    const j=/^\s*\d+\s*$/.test(lines[0])?1:0;
    const match=/^\s*(\S+)\s+-->\s+(\S+)(.*)$/.exec(lines[j]);
    if (!match || !lines.slice(j+1).join('').trim() || lines.slice(j+1).some(line=>/^\s*\d+:\d+:\d+.*-->/.test(line)))
      throw Error('Check the timing, text and blank line around cue '+(i+1)+'.');
    const a=move(timestamp(match[1])), b=move(timestamp(match[2]));
    if (a<0 || b<=a || b>=3600000000) throw Error('Cue '+(i+1)+' would end up negative, empty, reversed or past 999 hours. Check the anchors.');
    rows.push([i+1,match[1],stamp(a),stamp(b)]);
    lines[j]=stamp(a)+' --> '+stamp(b)+match[3];
    return lines.join('\r\n');
  });
  return {headline:rows.length+(rows.length===1?' cue retimed':' cues retimed'), note:'Timing scale ×'+scale.toFixed(6)+'. Verify a cue near the middle and check for cuts before publishing.',
    cols:['Cue','Original start','New start','New end'],rows, text:edited.join('\r\n\r\n')+'\r\n',filename:'retimed.srt'};
}
