'use strict';
(()=>{
 const get=id=>document.getElementById(id);
 const form=get('answer-check'), box=get('answer'), result=get('answer-note');
 const initial=result.textContent;
 const reset=()=>{result.textContent=initial;delete result.dataset.pass};
 function check(){
  const value=box.value.trim();
  result.dataset.pass=String(value==='0042');
  if(!value){result.textContent='Enter the fictional reply or choose one of the examples.';box.focus();return;}
  if(value==='0042')result.textContent='Exact match. Both zeros are still there. Check the next example before trusting a new model.';
  else if(value==='42')result.textContent='The two zeros are missing. 42 is the room number. The booking code is 0042.';
  else if(value.includes('0042'))result.textContent='The code is there, with extra text. This form expects just 0042.';
  else result.textContent='Different reply. The booking reference in this example is 0042. Check every character.';
 }
 form.onsubmit=event=>{event.preventDefault();check()};
 form.onreset=()=>{reset();get('copy-note').textContent=''};
 box.oninput=reset;
 form.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>{box.value=b.dataset.answer;check()});
 async function copy(id,status,label){
  const q=get(id),note=get(status);
  try{await navigator.clipboard.writeText(q.textContent);note.textContent=label+' copied.'}
  catch{
   const range=document.createRange();range.selectNodeContents(q);
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
   note.textContent=label+' selected. Choose Copy on your device.';
  }
 }
 get('copy-question').onclick=()=>copy('question','copy-note','Prompt');
 get('copy-model').onclick=()=>copy('model-name','model-note','Model name');
 get('copy-ctx').onclick=()=>copy('ctx-cmd','ctx-note','Command');
 const plan=get('planned-tokens'),readout=get('room-left');
 const sizes=document.querySelectorAll('.ctx-choices button');
 const tokens=n=>n.toLocaleString('en-US');
 let loaded=2048;
 function updateContext(){
  const total=plan.valueAsNumber,remaining=loaded-total;
  sizes.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.size)===loaded)));
  get('active-bar').setAttribute('width',loaded);
  get('loaded-count').textContent=tokens(loaded);
  get('plan-bar').setAttribute('width',total);
  get('planned-count').textContent=tokens(total);
  get('ctx-cmd').textContent=get('ctx-cmd').textContent.replace(/\d+$/,String(total));
  get('ctx-note').textContent='';
  readout.dataset.fit=String(remaining>=0);
  readout.textContent=remaining<0?'Short by '+tokens(-remaining)+' tokens.':
    remaining===0?'Exact fit. No room for extras.':tokens(remaining)+' tokens spare.';
 }
 sizes.forEach(b=>b.onclick=()=>{loaded=Number(b.dataset.size);updateContext()});
 plan.oninput=updateContext;
 window.addEventListener('pageshow',()=>{form.reset();updateContext()});
})();
