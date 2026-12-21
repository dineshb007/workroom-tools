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
