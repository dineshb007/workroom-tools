'use strict';
(()=>{
const examples=[{"input":"id,item,qty\n1,\"Tea tray\",1\n2,\"Key\"x\",4,9\n3,Cup,2","split":false,"blank":false,"line":3,"modes":{"whole":{"original":[["InvalidQuotes",2],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]},"chunk":{"original":[["InvalidQuotes",0],["InvalidQuotes",0],["InvalidQuotes",0],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]},"step":{"original":[["InvalidQuotes",0],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]}}},{"input":"id,item,qty\n1,\"Tea tray\",1\n\n2,\"Key\"x\",4,9\n3,Cup,2","split":false,"blank":true,"line":4,"modes":{"whole":{"original":[["InvalidQuotes",3],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]},"chunk":{"original":[["InvalidQuotes",0],["InvalidQuotes",0],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]},"step":{"original":[["InvalidQuotes",0],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]}}},{"input":"id,item,qty\n1,\"Tea\ntray\",1\n2,\"Key\"x\",4,9\n3,Cup,2","split":true,"blank":false,"line":4,"modes":{"whole":{"original":[["InvalidQuotes",2],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]},"chunk":{"original":[["InvalidQuotes",0],["InvalidQuotes",0],["InvalidQuotes",0],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]},"step":{"original":[["InvalidQuotes",0],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]}}},{"input":"id,item,qty\n1,\"Tea\ntray\",1\n\n2,\"Key\"x\",4,9\n3,Cup,2","split":true,"blank":true,"line":5,"modes":{"whole":{"original":[["InvalidQuotes",3],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]},"chunk":{"original":[["InvalidQuotes",0],["InvalidQuotes",0],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]},"step":{"original":[["InvalidQuotes",0],["TooManyFields",1]],"proposal":[["InvalidQuotes",1],["TooManyFields",1]]}}}];
function summary(errors) {
 const select = name => errors.filter(([code])=>code===name).map(([,i])=>i).join(', ');
 return [select('InvalidQuotes'),select('TooManyFields')];
}
const byId = id => document.getElementById('row-'+id);
const blank=byId('blank'),split=byId('split');
const choices=[...document.querySelectorAll('[data-reading]')];
const description={whole:'Read the whole file in one go.',chunk:'Read five characters at a time.',step:'Handle each returned row as it arrives.'};
let mode='whole';
function selected(){
  return examples.find(ex=>ex.blank===blank.checked && ex.split===split.checked);
}
function update(){
  const ex=selected(), run=ex.modes[mode];
  const list=ex.input.split('\n').map((text,i)=>{
    const li=document.createElement('li'), num=document.createElement('span'), code=document.createElement('code');
    num.textContent=i+1; code.textContent=text || 'Empty line';
    if (i+1===ex.line) li.className='fault';
    li.append(num,code);
    return li;
  });
  byId('code').replaceChildren(...list);
  byId('number').textContent=ex.line;
  byId('mode').textContent=description[mode];
  const values=[...summary(run.original),...summary(run.proposal)];
  ['q','f','fix-q','fix-f'].forEach((id,i)=>byId(id).textContent=values[i]);
  const count=run.original.filter(([code])=>code==='InvalidQuotes').length;
  const observations={
    whole:'The quote warning counts '+(ex.blank?'the header and blank line. The extra field warning skips both.':'the header. The extra field warning skips it.'),
    chunk:'One bad quote appeared '+count+' times as the incomplete record was read again.',
    step:'The current row has index 0 inside the callback. The extra field uses index 1 in the imported list.'
  };
  byId('note').textContent='The key is on line '+ex.line+'. '+observations[mode];
  for (const button of choices) button.setAttribute('aria-pressed',button.dataset.reading===mode);
}
for(const box of [blank,split])box.addEventListener('change',update);
for(const b of choices)b.addEventListener('click',()=>{mode=b.dataset.reading;update()});
byId('save').addEventListener('click',()=>{
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([selected().input],{type:'text/csv;charset=utf-8'}));
  link.download='orders.csv';
  link.href=url;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
});
update();
for(const group of document.querySelectorAll('.row-options,.row-modes'))group.hidden=false;

})();
