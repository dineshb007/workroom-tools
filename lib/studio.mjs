function clean(value,name,max=140) {
  if (!value?.trim() || value.length>max || /[\u0000-\u001f]/.test(value)) throw Error('Enter a single line of up to '+max+' characters for '+name+'.');
  return value.trim();
}

export function handover({title,tasks}) {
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
export function printSize({px,py,width,height,bleed,unit,goal}) {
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
export function campaigns({url,campaign,channels}) {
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

export function scope({project,currency,rate,request,delay,items}) {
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
