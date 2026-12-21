'use strict';
(()=>{
function sample(tool) {
 return Object.fromEntries(tool.fields.map(([key,,,value])=>[key,value]));
}
function evaluate(tool,input) {
 if(!input || Array.isArray(input) || typeof input!=='object')throw Error('Give one object of named inputs.');
 const values={};
 for(const [key,label,type,,lo,hi] of tool.fields){
  let s=input[key];
  if(!Object.hasOwn(input,key)||!['string','number'].includes(typeof s)||!String(s).trim())throw Error('Enter a value for '+label+'.');
  s=String(s);
  // Tabs at the edges of a table can represent empty cells.
  if(tool.id!=='sheet-to-json')s=s.trim();
  if(type==='number'||type==='int'){
   if(!/^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[Ee][+-]?\d+)?$/.test(s))throw Error('Use a number for '+label+'.');
   const n=Number(s);
   if(!Number.isFinite(n)||n<lo||n>hi||(type==='int'&&!Number.isSafeInteger(n)))throw Error(label+' needs a '+(type==='int'?'whole number':'number')+' between '+lo+' and '+hi+'.');
   values[key]=n;
  }else{
   if(type==='select'&&!lo.includes(s))throw Error('Choose one of the listed options for '+label+'.');
   if(type==='date'&&(!/^(?:19\d\d|20\d\d|21\d\d)-\d\d-\d\d$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s))throw Error('Use a real date between 1900 and 2199.');
   if(type==='time'&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Use a time such as 14:30.');
   if(s.includes('\u0000')||s.length>(type==='textarea'?30000:300)||(type!=='textarea'&&/[\r\n]/.test(s)))throw Error('Check the length or line breaks in '+label+'.');
   values[key]=s;
  }
 }
 for(const key of Object.keys(input))if(!Object.hasOwn(values,key))throw Error('An input name was not recognised. Check the example.');
 const result=tool.run(values);
 if(!result||typeof result!=='object'||Array.isArray(result)||!Object.keys(result).length||
     Object.values(result).some(v=>typeof v!=='string'&&!Number.isFinite(v)))throw Error('Check the inputs. This combination has no usable result.');
 return result;
}

function ledger(raw,name) {
 const lines=raw.split(/\r\n?|\n/),rows=new Map();
 if(lines.length>500)throw Error('Use up to 500 rows per list.');
 for (const [i,line] of lines.entries()){
  const cells=line.split('|').map(c=>c.trim());
  if(cells.length!==2||!/^[-A-Za-z0-9_.\/]{1,50}$/.test(cells[0])||!/^-?\d{1,10}(?:\.\d{1,2})?$/.test(cells[1]))throw Error('Check '+name+' row '+(i+1)+'. Use a reference like INV-002 and a plain amount, separated by |.');
  const [ref,number]=cells;
  const [major,fraction='']=number.replace(/^-/,'').split('.');
  const amount=(number.startsWith('-')?-1:1)*(Number(major)*100+Number(fraction.padEnd(2,'0')));
  if(!rows.has(ref))rows.set(ref,[]);
  rows.get(ref).push({amount,line:i+1});
 }
 return rows;
}
function money(n){return (n<0?'-':'')+Math.floor(Math.abs(n)/100)+'.'+String(Math.abs(n)%100).padStart(2,'0')}
const family = [
 {
 id:'payment-match',title:'Match payments to invoices',
 summary:'Check two redacted lists for missing references, duplicates and amount differences. Keep every exception visible.',
 prompt:'I have three invoices and three payments. Match the references first, then flag anything repeated, missing or paid at a different amount.',
 fields:[['currency','Currency code for both lists','text','AED'],['bills','Invoices, one reference | amount per line','textarea','INV-001 | 150\nINV-002 | 80\nINV-003 | 30'],['paid','Payments, one reference | amount per line','textarea','INV-001 | 150.00\nINV-002 | 75\nINV-004 | 30']],
 steps:['Prepare two lists for the same period and currency. Use made-up reference codes in place of names or account details. Positive amounts must mean the same thing in both lists.','Group by exact reference, including leading zeros. Count a match only if each side has one row and the amounts agree to the cent.','Check every exception against the original documents. Read differences as payment minus invoice. Keep split payments and repeated references for manual review.'],
 limit:'Simple one-to-one review for currencies with two decimal places. A matched amount alone cannot prove settlement. This never updates a ledger.',
 example:['Exact pairs','1'],
 run({currency,bills,paid}){
  if(!/^[A-Z]{3}$/.test(currency))throw Error('Enter one three-letter currency code in capital letters.');
  const a=ledger(bills,'invoice'),b=ledger(paid,'payment'),refs=new Set([...a.keys(),...b.keys()]);
  const exact=[],review=[]; let total=0;
  for(const ref of refs){
   const i=a.get(ref)||[],p=b.get(ref)||[];
   if(i.length>1||p.length>1){review.push(ref+' · '+i.length+' invoice rows and '+p.length+' payment rows. Check duplicates or splits.');continue}
   if(!i.length||!p.length){review.push(ref+' · '+(!i.length?'No invoice':'No payment'));continue}
   const gap=p[0].amount-i[0].amount;
   if(gap!==0){review.push(ref+' · Difference '+currency+' '+money(gap));continue}
   total+=i[0].amount;
   exact.push(ref+' · Invoice row '+i[0].line+' and payment row '+p[0].line);
  }
  return {'Exact pairs':exact.length,'Review these references':review.join('\n')||'None','Matched total':currency+' '+money(total),'Matched rows':exact.join('\n')||'None','References for review':review.length};
 }
 },
 {
 id:'notes-to-tasks',title:'Turn notes into a task list',
 summary:'Pull marked actions out of messy meeting notes. Each task keeps its original line number, owner and agreed date.',
 prompt:'Pull the TODO lines out of my notes, keep the original wording and tell me which tasks still need an owner or a date.',
 fields:[['notes','Notes. Use TODO | owner | YYYY-MM-DD | action and leave unknown fields empty','textarea','The site opens on Friday.\nTODO | Design | 2027-01-06 | Export the final logo\nThe price is still under discussion.\nTODO | | | Check the printed proof\nTODO | Studio | 2027-01-04 | Test the quote form']],
 steps:['Paste the notes. Mark confirmed actions with TODO and separate owner, due date and action with bars. Leave an unknown owner or date blank.','Keep the wording of the action and its source line. Sort dated tasks first and list missing details separately.','Check the list with the team. Assign an owner or date only after someone confirms it. Unmarked lines stay out of the list.'],
 limit:'This uses explicit markers. It does not guess which ideas are promises, create calendar entries or notify anyone. Line numbers start at the first non-empty line.',
 example:['Open actions','3'],
 run({notes}){
  const rows=[];
  notes.split(/\r\n?|\n/).forEach((s,i)=>{
   if(!/^\s*TODO\b/i.test(s))return;
   const cells=s.split('|').map(x=>x.trim());
   if(cells.length!==4||!/^TODO$/i.test(cells[0])||!cells[3])throw Error('Line '+(i+1)+' needs TODO | owner | date | action.');
   const [,owner,when,task]=cells;
   if(when&&(!/^(?:19|20|21)\d\d-\d\d-\d\d$/.test(when)||!Number.isFinite(Date.parse(when))||new Date(when).toISOString().slice(0,10)!==when))throw Error('Check the date on line '+(i+1)+' or leave it blank.');
   rows.push({owner,when,task,line:i+1});
  });
  if(!rows.length)throw Error('Mark an agreed action with TODO | owner | date | action.');
  if(rows.length>250)throw Error('Use up to 250 actions at a time.');
  rows.sort((a,b)=>(a.when||'z').localeCompare(b.when||'z')||a.line-b.line);
  return {'Open actions':rows.length,'Task list':rows.map(r=>'[ ] '+(r.when||'Date needed')+' · '+(r.owner||'Owner needed')+' · '+r.task+' (line '+r.line+')').join('\n'),
    'Details missing on lines':rows.filter(r=>!r.owner||!r.when).map(r=>r.line).join(', ')||'None'};
 }
 }
];

const one=s=>document.querySelector(s);
const tool=family.find(t=>t.id===one('#quick').dataset.tool),form=one('#quick');
const fieldFor=key=>form.elements.namedItem(key);
const message=one('#notification'),results=one('#results'),before=one('#before-run');
let last=null;
function reset(){
 results.hidden=true; before.hidden=false; message.textContent='';last=null;
 one('#values').replaceChildren();
 one('#sheet-map')?.replaceChildren();
 one('#folded')?.remove();
 one('#copy-output').value='';one('#copy-output').hidden=true;
 one('#result-status').textContent='';
}
function show(data){
 const entries=Object.entries(data);
 const frag=document.createDocumentFragment();
 for(const [label,val] of entries){
  const term=document.createElement('dt'),def=document.createElement('dd');
  term.textContent=label;def.textContent=val;frag.append(term,def);
 }
 one('#values').replaceChildren(frag);last=data; before.hidden=true;results.hidden=false;
 one('#result-title').focus({preventScroll:true});
 if(window.matchMedia('(max-width:850px)').matches||results.getBoundingClientRect().top<0)results.scrollIntoView({block:'start'});
}
function run(){
 reset();
 if(!form.reportValidity())return;
 try{
  const input=Object.fromEntries(new FormData(form));
  const data=evaluate(tool,input);
  if(tool.draw)tool.draw(input,data);
  show(data);
  message.textContent='Ready. Check your result below.';
 }catch(e){message.textContent=e.message;message.focus();}
}
form.oninput=reset;
form.onsubmit=e=>{e.preventDefault();run()};
for(const el of document.querySelectorAll('[data-example]'))el.onclick=()=>{
 for(const [key,value] of Object.entries(sample(tool)))fieldFor(key).value=value;
 run();
};
one('#clear').onclick=()=>{
 form.reset(); reset();
 for(const [key] of tool.fields)fieldFor(key).value='';
 fieldFor(tool.fields[0][0]).focus();
};
function asText(data){return Object.entries(data).map(([key,value])=>key+'\n'+value).join('\n\n')}
one('#copy').onclick=async()=>{
 if(!last)return;
 const snapshot=last,value=asText(last);
 try{
  await navigator.clipboard.writeText(value);
  if(last===snapshot)one('#result-status').textContent='Copied.';
 }catch{
  if(snapshot!==last)return;
  const ta=one('#copy-output');
  ta.hidden=false;ta.value=value;ta.focus();ta.select();
  one('#result-status').textContent='Press Ctrl+C or ⌘C to copy.';
 }
};
function download(data,ext){
 const url=URL.createObjectURL(new Blob([data+'\n'],{type:ext==='json'?'application/json':'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=tool.id+'.'+ext;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
}
one('#save').onclick=()=>{if(last)download(tool.title+'\n\n'+asText(last)+'\n\n'+tool.limit,'txt')};
one('#save-json').onclick=()=>{if(last)download(tool.id==='sheet-to-json'?last.JSON:JSON.stringify(last,null,2),'json')};
one('#print').onclick=()=>window.print();
window.addEventListener('pageshow',e=>{if(e.persisted)reset()});

})();
(() => {
  const strip = document.querySelector('.kit-line');
  const url = document.querySelector('link[rel="canonical"]')?.href;
  if (!strip || !url) return;

  const button = document.createElement('button');
  const note = document.createElement('span');
  button.type = 'button';
  button.id = 'copy-link';
  button.className = 'outline';
  button.textContent = 'Copy tool link';
  note.id = 'link-status';
  note.setAttribute('role', 'status');
  strip.append(button, note);
  button.addEventListener('click', async () => {
    note.replaceChildren();
    try {
      // Only the published address. Never copy file paths, form entries or query strings.
      await navigator.clipboard.writeText(url);
      note.textContent = 'Tool link copied. Your data stays here.';
    } catch {
      const box = document.createElement('input');
      box.setAttribute('aria-label', 'Public tool link');
      box.readOnly = true;
      box.value = url;
      note.append('Choose Copy on your device. ', box);
      box.select();
    }
  });
})();
