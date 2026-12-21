// The build supplies the two recorded samples. Uploaded files stay in memory.
const by=id=>document.getElementById(id);
const model=by('order-model'), style=by('wording'), picker=by('request-no'),file=by('own-run');
const teams=samples[0].order;
const definitions=[
 'new stays, price enquiries, changes or cancellations',
 'cleaning the room, linens, supplies or waste',
 'a physical fault, damaged fittings or broken equipment',
 'unclear, outside the list, or more than one team needed'
];
const valid=v=>teams.includes(v);
const changed=(a,b)=>valid(a)&&valid(b)&&a!==b;
const passed=(a,b)=>valid(a)&&a===b&&a!=='Review';
function draw(){
 const detailed=style.value==='explained';
 const [left,right]=detailed?['explained','explainedReverse']:['first','prompt'];
 const rows=samples[Number(model.value)].compare;
 const i=Number(picker.value),r=rows[i],a=r.answers[left],b=r.answers[right];
 by('earlier').disabled=i===0;
 by('later').disabled=i===rows.length-1;
 by('question').textContent='“'+r.message+'”';
 by('one').textContent=a||'Invalid';
 by('two').textContent=b||'Invalid';
 const outcome=!valid(a)||!valid(b)?'At least one answer was invalid.':a===b?'Both answers agree.':'The answers differ.';
 by('verdict').textContent=outcome+' Expected team — '+r.expected+'.';
 const names=teams.map((t,i)=>detailed?t+' = '+definitions[i]:t);
 for(const [id,labels] of [['team-list',names],['team-reversed',names.slice().reverse()]]){
  by(id).replaceChildren(...labels.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
 }
 const pairs=rows.map(({answers,expected})=>[answers[left],answers[right],expected]);
 const complete=pairs.filter(([a,b])=>valid(a)&&valid(b));
 const sent=pairs.filter(([a,b])=>passed(a,b));
 by('votes-summary').textContent=complete.filter(([a,b])=>a!==b).length+' changed out of '+complete.length+' valid pairs. '+
  sent.length+' of 20 passed the two-vote rule. '+sent.filter(([a,,e])=>a!==e).length+' went to the wrong team.';
}
for(const el of [model,style,picker])el.onchange=draw;
by('earlier').onclick=()=>{picker.selectedIndex--;draw()};
by('later').onclick=()=>{picker.selectedIndex++;draw()};
const guest=document.querySelector('.guest');
function route(){
 const checked=Array.from(guest.querySelectorAll('input:checked'),c=>c.value);
 by('destination').textContent=!checked.length?'Choose a request above.':
  checked.length===1&&checked[0]!=='Review'?'Send to '+checked[0]+'.':'Ask the front desk to review this request.';
}
guest.onchange=route;
function check(data){
 if(!data||typeof data.model!=='string'||!data.model.trim()||data.model.length>160||
    !Array.isArray(data.order)||data.order.length!==4||!teams.every((t,i)=>data.order[i]===t))throw Error();
 let different=0,invalid=0;
 for(const key of ['isolate','compare']){
  const template=samples[0][key];
  if(!Array.isArray(data[key])||data[key].length!==template.length)throw Error();
  for(const [i,row] of data[key].entries()){
   if(row?.message!==template[i].message||row?.expected!==template[i].expected)throw Error();
   for(const k of Object.keys(template[i].answers)){
    for(const v of [row.answers[k],row.repeat[k]]){
     if(v===null)invalid++;else if(!valid(v))throw Error();
    }
    if(row.answers[k]!==row.repeat[k])different++;
   }
  }
 }
 return {different,invalid};
}
let seq=0;
file.onchange=async()=>{
 const ticket=++seq, f=file.files[0];
 if(!f)return;
 try{
  if(f.size>131072)throw Error();
  const data=JSON.parse(await f.text());
  if(ticket!==seq)return;
  const {different,invalid}=check(data);
  const count=key=>data.isolate.filter(r=>changed(r.answers.first,r.answers[key])).length;
  const summary=data.compare.map(({answers,expected})=>[answers,expected]);
  const rates=(a,b)=>summary.filter(([v])=>passed(v[a],v[b])).length;
  samples[2]=data;
  if(model.options.length===2)model.add(new Option('My run','2'));
  model.value='2';draw();
  by('own-compare').textContent='Of 12 requests, '+count('prompt')+' changed with the question, '+count('schema')+' with the allowed answers and '+count('reverse')+
   ' with both. Only valid pairs count as changes. On the next 20 requests the two-vote rule passed '+rates('first','prompt')+' with names and '+rates('explained','explainedReverse')+' with descriptions.';
  by('read-status').textContent=data.model+' · '+invalid+' invalid replies out of 256. '+different+' of 128 answers differed on the repeat, including changes to or from an invalid reply.';
  by('own-results').hidden=false;
 }catch{
  if(ticket!==seq)return;
  by('read-status').textContent='Choose an unchanged study.py report up to 128 KB. The last valid selection is unchanged.';
 }
};
draw();route();
