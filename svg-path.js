'use strict';
(()=>{
// Coordinates are exact within the documented decimal range. Keep all original
// drawing operands intact, rewriting a relative move only if a new Z affects it.
const lengths={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};
const scale=1000000000n, limit=1000000n*scale;
const number=/[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?/y;

function decimal(s){
 const [mantissa,exponent='0']=s.toLowerCase().split('e');
 const e=Number(exponent);
 if(s.length>48||Math.abs(e)>40)throw Error('Use shorter numbers with exponents between −40 and 40.');
 const digits=BigInt(mantissa.replace('.','')), decimals=(mantissa.split('.')[1]||'').length;
 const power=e-decimals+9, factor=10n**BigInt(Math.abs(power));
 if(power<0&&digits%factor)throw Error('Use at most nine decimal places. No values were rounded.');
 const v=power>=0?digits*factor:digits/factor;
 if(v>limit||v< -limit)throw Error('Keep each number within ±1,000,000.');
 return v;
}
const printable=v=>(v<0n?'-':'')+String((v<0n?-v:v)/scale)+('.'+String((v<0n?-v:v)%scale).padStart(9,'0')).replace(/\.?0+$/,'');
const pair=p=>p.map(printable).join(' ');

function parse(text){
 if(typeof text!=='string'||!text.trim())throw Error('Paste one path’s d value, starting with M or m.');
 if(text.length>64000)throw Error('Please use a path of 64,000 characters or less.');
 if(/[<>"'=]/.test(text))throw Error('Paste only the numbers and commands inside d, without quotes or SVG tags.');
 let i=0,repeat='',point=[0n,0n],part,count=0;
 const groups=[];
 const fail=msg=>{throw Error(msg+' Check character '+(i+1)+'.')};
 function skip(){while(i<text.length&&/[ \t\n\r]/.test(text[i]))i++}
 function start(move){
  part={move,start:point,end:point,closed:false,segments:[]};
  groups.push(part);
 }
 while(i<text.length){
  skip();if(i===text.length)break;
  const explicit=/[a-zA-Z]/.test(text[i])&&Object.hasOwn(lengths,text[i].toUpperCase());
  if(!explicit&&(!repeat||!/[0-9+.,-]/.test(text[i])))fail('Expected a path command.');
  const cmd=explicit?text[i++]:repeat, op=cmd.toUpperCase(), rel=cmd!==op;
  if(!groups.length&&op!=='M')throw Error('A path must start with M or m.');
  if(++count>2000)throw Error('This example handles up to 2,000 command groups.');
  if(op==='Z'){
   point=part.start;part.closed=true;repeat='';continue;
  }
  const values=[],raw=[];
  for(let j=0;j<lengths[op];j++){
   skip();
   if((j||!explicit)&&text[i]===','){i++;skip()}
   let token;
   if(op==='A'&&(j===3||j===4)){
    if(text[i]!=='0'&&text[i]!=='1')fail('An arc flag must be 0 or 1.');
    token=text[i++];
   }else{
    number.lastIndex=i;
    const m=number.exec(text);
    if(!m)fail('Missing a number for '+cmd+'.');
    token=m[0];i=number.lastIndex;
   }
   if(op==='A'&&j<2&&/^[+-]/.test(token))throw Error('Arc radii must be unsigned.');
   values.push(decimal(token));raw.push(token);
  }
  repeat=op==='M'?(rel?'l':'L'):cmd;
  if(part?.closed&&op!=='M')start('');
  const x=point[0],y=point[1];
  if(op==='H')point=[values[0]+(rel?x:0n),y];
  else if(op==='V')point=[x,values[0]+(rel?y:0n)];
  else point=[values.at(-2)+(rel?x:0n),values.at(-1)+(rel?y:0n)];
  if(point.some(v=>v>limit||v< -limit))throw Error('Keep path positions within ±1,000,000.');
  const code=cmd+raw.join(' ');
  if(op==='M')start(code);
  else {part.end=point;part.segments.push(code)}
 }
 if(!groups.some(g=>g.segments.length))throw Error('Add a line or curve after the starting point.');
 return {groups,count};
}

function inspectPath(text){
 const {groups,count}=parse(text), parts=[],raw=[],blind=[],fixed=[];
 let shift=[0n,0n],anchor=false,changes=0,moved=0;
 for(const g of groups){
  const {move,start,end,closed,segments}=g;
  const relative=!move||move.startsWith('m'), open=!closed&&segments.length>0;
  if(!relative)shift=[0n,0n];
  const rebase=relative&&anchor;
  const draw=segments.join(' '),suffix=closed?'Z':'',added=open?'Z':'';
  const d=move+' '+draw+suffix;
  raw.push(d);blind.push(d+added);
  fixed.push((rebase?'M'+pair(start):move)+' '+draw+suffix+added);
  if(open)changes++;
  if(segments.length){
   if(shift.some(Boolean))moved++;
   parts.push({start:pair(start),end:pair(end),open,shift:pair(shift),rebase});
  }
  // A Z restores the starting position. In the naive version the next m
  // inherits this difference, which can accumulate across several contours.
  anchor=open&&start.some((v,j)=>v!==end[j]);
  if(open)shift=shift.map((v,j)=>v+start[j]-end[j]);
 }
 const output=changes?fixed.join(' '):text.trim();
 if(count+changes>2000)throw Error('The closed version would exceed 2,000 command groups. Try a smaller path.');
 if(output.length>64000)throw Error('The result is too long to check here. Try a smaller path.');
 return {original:raw.join(' '),blind:blind.join(' '),fixed:output,changes,moved,parts};
}

const byId=id=>document.getElementById(id);
const input=byId('path-in'),output=byId('path-out'),sample=input.value;
const error=byId('path-error'),result=byId('path-result'),note=byId('copy-message');
const paper=byId('sailboat'),drawing=byId('artwork'),ghost=byId('original-shadow'),seams=byId('seams');
const variants=[...document.querySelectorAll('[data-view]')];
const rule=byId('rule');
let data,boat=true,active='blind',bounds;

const descriptions={
 original:['Two open sails','The small sail starts at (56, 42). The browser fills both triangles even with an edge missing from each one.'],
 blind:['40 units to the right','The little sail starts at (96, 42). Closing the first sail changed where the next move began.'],
 fixed:['Back at (56, 42)','Both sails are closed. The capital M sets the second starting point directly, so the sail stays on the boat.']
};
function viewBox(){
 // Use the same frame in every mode. Only normalised path commands reach SVG.
 const boxes=[data.original,data.blind,data.fixed].map(d=>{
  drawing.setAttribute('d',d);return drawing.getBBox();
 });
 const x=Math.min(...boxes.map(b=>b.x)), y=Math.min(...boxes.map(b=>b.y));
 const w=Math.max(...boxes.map(b=>b.x+b.width))-x, h=Math.max(...boxes.map(b=>b.y+b.height))-y;
 if(![x,y,w,h].every(Number.isFinite)||Math.max(w,h)>1e8)throw Error('Please use a smaller drawing area for this preview.');
 const pad=Math.max(w,h,1e-8)*.11;
 return [x-pad,y-pad,w+2*pad,h+2*pad].join(' ');
}
function show(mode){
 if(!data)return;
 active=mode;
 const original=mode==='original',blind=mode==='blind';
 const moved=!!data.moved&&blind,trace=moved&&!boat,open=original&&data.changes;
 variants.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===mode)));
 paper.setAttribute('viewBox',bounds);
 for(const name of ['harbour','ports'])byId(name).style.display=boat?'':'none';
 byId('drift-guide').style.display=moved&&boat?'':'none';
 drawing.setAttribute('fill',boat?'url(#paint)':'#ff743c');
 drawing.setAttribute('d',data[mode]);
 ghost.setAttribute('d',trace?data.original:'');
 for(const shape of [drawing,ghost])shape.setAttribute('fill-rule',rule.value);
 seams.setAttribute('d',open?data.parts.filter(g=>g.open).map(g=>'M'+g.end+' L'+g.start).join(' '):'');
 const howMany=data.parts.length;
 byId('art-count').textContent=howMany+(howMany===1?' shape':' shapes');
 byId('picture-label').textContent=boat?'01 / Two sails':'02 / Your path';
 byId('view-label').textContent=boat?'Drawing units':'Fit to frame';
 byId('sail-key').textContent=moved?'Dotted line = original position':open?'Dotted line = missing close':data.changes||!original?'Closed outlines':'Already closed';
 const [title,text]=boat?descriptions[mode]:original?[data.changes+' open','A fill can hide a gap. Check whether the outlines are meant to be closed.']:
 blind?[data.moved===1?'1 start moved':data.moved+' starts moved',data.moved?'A pale copy shows the original fill. Compare the outlines before using a result.':'Adding Z left the starting points in place. Strokes can still change.']:
 ['Positions kept','The closed version uses the original starting points. Check any holes and corners before importing.'];
 byId('sail-title').textContent=boat?'A boat drawn with one SVG path':'Drawing from your path data';
 byId('sail-desc').textContent=title+'. '+text;
 byId('sail-state').textContent=title;byId('sail-why').textContent=text;
}
function details(){
 const box=document.querySelector('.sail-table');
 const table=document.createElement('table');
 const row=(values,kind)=>{
  const tr=table.insertRow();
  for(const value of values){const c=document.createElement(kind);if(kind==='th')c.scope='col';c.textContent=value;tr.append(c)}
 };
 row(['Part','Start','Before Z','Shift if Z alone'],'th');
 for(const [i,g] of data.parts.entries())row([i+1+(g.open?' · open':' · closed'),g.start,g.end,g.shift],'td');
 box.replaceChildren(table);
}
function stale(value){
 const stage=byId('compare');
 stage.classList.toggle('stale',value);stage.inert=value;
}
function analyse(mode){
 error.textContent='';note.textContent='';result.hidden=true;output.value='';
 try{
  data=inspectPath(input.value);boat=input.value.trim()===sample;
  bounds=boat?'-5 -10 136 79':viewBox();
  rule.value='nonzero';rule.closest('label').hidden=boat;
  const n=data.changes,m=data.moved;
  byId('path-count').textContent=n?n+(n===1?' open outline':' open outlines'):'All outlines closed';
  byId('risk-count').textContent=!n?'Every drawn part has a close command. No edit needed.':!m?'Adding Z keeps every starting point here. Check the stroke before using it.':
   (m===1?'One starting point moves':m+' starting points move')+' if you just add Z.';
  byId('path-export').hidden=!n;
  output.value=n?data.fixed:'';
  byId('breakdown').open=false;details();
  stale(false);result.hidden=false;show(mode);
 }catch(e){
  data=null;stale(true);error.textContent=e.message;input.setAttribute('aria-invalid','true');input.focus();
 }
}
input.addEventListener('input',()=>{
 data=null;output.value='';error.textContent='';note.textContent='';
 result.hidden=true;stale(true);input.removeAttribute('aria-invalid');
});
variants.forEach(b=>b.onclick=()=>show(b.dataset.view));
rule.onchange=()=>show(active);
byId('path-go').onclick=()=>{
 input.removeAttribute('aria-invalid');analyse('original');
 if(data){byId('path-count').tabIndex=-1;byId('path-count').focus({preventScroll:true});result.scrollIntoView({block:'nearest'})}
};
byId('restore-boat').onclick=()=>{
 input.removeAttribute('aria-invalid');input.value=sample;analyse('blind');
 variants[1].focus({preventScroll:true});byId('compare').scrollIntoView({block:'nearest'});
};
byId('copy-path').onclick=async()=>{
 if(!data||!output.value)return;
 const value=output.value;
 try{
  await navigator.clipboard.writeText(value);
  if(output.value===value)note.textContent='Closed path copied.';
 }catch{
  if(output.value===value){output.focus();output.select();note.textContent='Path selected. Use your usual copy command.'}
 }
};
byId('save-path').onclick=()=>{
 if(!data||!output.value)return;
 const a=document.createElement('a');a.download='closed-path.txt';
 a.href=URL.createObjectURL(new Blob([output.value+'\n'],{type:'text/plain'}));a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
analyse('blind');

})();