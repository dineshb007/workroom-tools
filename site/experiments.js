'use strict';
(()=>{
 const by=id=>document.getElementById(id);
 const lower=by('lower');
 if(lower){
  const update=()=>{
   const k=Number(lower.value);
   by('equation').textContent='−2 × 8 + 3 × 9 = 11\n'+k+' × 8 + 1 × 9 = '+(8*k+9);
   by('validity').textContent=k===0?'The matrix is upper triangular. The answer satisfies both equations.':'There is a '+k+' below the diagonal. The second result is '+Math.abs(8*k)+' too '+(k<0?'low.':'high.');
  };
  lower.addEventListener('input',update);
  by('correct').addEventListener('click',()=>{lower.value='0';update();lower.focus()});
  return;
 }
 const body=by('experiment-table').querySelector('tbody');
 const original=Array.from(body.rows,row=>{
  const [message,expected,first,reverse]=Array.from(row.cells,c=>c.textContent);
  return {message,expected,first,reverse};
 });
 const model=by('lab-summary').textContent.split(' · ')[0];
 const choices=new Set(original.map(r=>r.expected));
 const file=by('lab-file'),filter=by('mode');
 const saved={model,rows:original};
 let current=saved,generation=0;
 function draw(){
  const {rows,model}=current;
  const count=key=>rows.filter(r=>r[key]===r.expected).length;
  const both=r=>r.first===r.expected&&r.reverse===r.expected;
  const flip=r=>r.first!==r.reverse;
  const visible=rows.filter(r=>filter.value==='all'||(filter.value==='flip'?flip(r):filter.value==='both'?both(r):!flip(r)&&r.first!==null&&!both(r)));
  by('lab-summary').textContent=model+' · '+count('first')+'/'+rows.length+' correct in the first order, '+count('reverse')+'/'+rows.length+' in reverse, '+rows.filter(both).length+' correct both times. Showing '+visible.length+' requests.';
  body.replaceChildren();
  for(const r of visible){
   const tr=body.insertRow();
   for(const key of ['message','expected','first','reverse']){
    tr.insertCell().textContent=r[key]??'No valid reply';
   }
  }
  if(!visible.length){
   const td=body.insertRow().insertCell();td.colSpan=4;td.textContent='No requests match this filter.';
  }
 }
 filter.addEventListener('change',draw);
 by('reset-lab').addEventListener('click',()=>{
  generation++;current=saved;filter.value='all';file.value='';draw();
  by('lab-status').textContent='Recorded test restored.';
 });
 file.addEventListener('change',async()=>{
  const f=file.files[0],ticket=++generation;
  if(!f)return;
  try{
   if(f.size>128*1024)throw Error();
   const data=JSON.parse(await f.text());
   if(ticket!==generation)return;
   if(!Array.isArray(data.rows)||data.rows.length!==original.length||typeof data.model!=='string'||!data.model.trim()||data.model.length>160)throw Error();
   for(const [i,row] of data.rows.entries()){
    if(row.message!==original[i].message||row.expected!==original[i].expected||![row.first,row.reverse].every(v=>v===null||choices.has(v)))throw Error();
   }
   current=data;filter.value='all';draw();
   by('lab-status').textContent='Read your file locally. The totals come from the individual answers in your report.';
  }catch{
   if(ticket===generation)by('lab-status').textContent='Use the original 12 requests and labels in a Local Lab JSON report up to 128 KB. The table has not changed.';
  }
 });
 const commands=by('commands'),base=commands.textContent;
 by('platform').addEventListener('change',event=>{commands.textContent=base.replaceAll('python3',event.target.value)});
 draw();
})();
