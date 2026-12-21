const query=document.querySelector('#find'),select=document.querySelector('#sort-group');
const entries=[...document.querySelectorAll('[data-entry]')],total=document.querySelector('#found');
const list=document.querySelector('#lookup'),none=document.querySelector('#no-results');
const label=list.dataset.kind;
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const index=entries.map(card=>[card,norm(card.textContent+' '+card.dataset.entry+' '+card.dataset.key.replaceAll('-',' '))]);
function draw(){
 const words=norm(query.value).trim().split(/\s+/);
 let n=0;
 for(const [card,text] of index){
  card.hidden=!!((select.value && card.dataset.entry!==select.value)||!words.every(w=>text.includes(w)));
  if(!card.hidden)n++;
 }
 for(const group of document.querySelectorAll('.collection'))group.hidden=!group.querySelector('[data-entry]:not([hidden])');
 total.textContent=n+' '+label+(n===1?'':'s');none.hidden=n>0;
}
function clear(){select.value='';query.value='';draw();query.focus()}
query.oninput=draw;select.onchange=draw;
document.querySelectorAll('[data-reset]').forEach(b=>b.onclick=clear);
list.onsubmit=e=>{e.preventDefault();draw()};
const filter=new URLSearchParams(location.search).get('group');
if([...select.options].some(o=>o.value===filter))select.value=filter;
draw();
