'use strict';
(()=>{
 const el=id=>document.getElementById(id);
 const form=el('ask'),route=form.elements.namedItem('route'),target=el('send');
 const base='https://github.com/dineshb007/workroom-tools/issues';
 const isPublic=()=>['issue','bug'].includes(route.value);
 const kind=()=>route.selectedOptions[0].textContent;
 function refresh(){
  el('preview').hidden=true;
  target.removeAttribute('href');el('draft').textContent='';el('draft-message').textContent='';
  el('where').textContent=isPublic()?'Public on GitHub. You’ll review it before posting. GitHub sign-in is required.':'Private email draft. You’ll review it in your mail app before sending.';
 }
 function initial(){
  const type=new URLSearchParams(location.search).get('type');
  if([...route.options].some(o=>o.value===type))route.value=type;
  refresh();
 }
 initial();form.oninput=refresh;route.onchange=refresh;
 form.onreset=()=>queueMicrotask(refresh);
 form.addEventListener('submit',e=>{
  e.preventDefault();refresh();
  const info=new FormData(form),field=n=>String(info.get(n)).trim();
  for(const key of ['subject','detail','expected'])if(!field(key)){el('where').textContent='Fill in each field before reviewing.';form.elements.namedItem(key).focus();return}
  const publicPost=isPublic();
  const title='['+field('field')+'] '+field('subject');
  const goal=route.value==='bug'?'Tool issue':route.value==='project'?'Project enquiry':publicPost?'Open problem':'Private question';
  const body=goal+'\n\nWhat happens now\n'+field('detail')+'\n\nWhat I need\n'+field('expected');
  if(publicPost&&(/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:^|\s)@\w|gh[pousr]_\w+|sk-[a-z0-9_-]{15,}|(?:password|api[_ -]?key)\s*[:=]|(?:\d[ -]?){12,}/i.test(title+' '+body))){
   el('where').textContent='Remove possible contact details, long numbers, account mentions or keys. Use invented data for a public report.';return;
  }
  const href=publicPost?base+'/new?title='+encodeURIComponent(title)+'&body='+encodeURIComponent(body):
   'mailto:dineshbabariya007@gmail.com?subject='+encodeURIComponent('Workroom '+title)+'&body='+encodeURIComponent(body);
  const large=href.length>1800;
  target.href=large?(publicPost?base+'/new':'mailto:dineshbabariya007@gmail.com'):href;
  target.target=publicPost?'_blank':'_self';
  target.textContent=publicPost?'Review on GitHub ↗':'Open email draft ↗';
  el('route-title').textContent=publicPost?'Public GitHub draft':'Private email draft';
  el('draft').textContent=title+'\n\n'+body;
  el('instructions').textContent=(large?'Copy the message and paste it into the next window. ':'')+
   (publicPost?'Opening GitHub shares this draft with GitHub. Review it there, then choose Create to post. Nothing has been posted yet.':'Your email app will open. Send from there, or copy the text and email dineshbabariya007@gmail.com. No email has been sent.');
  el('preview').hidden=false;el('route-title').focus();
 });
 el('copy-draft').onclick=async()=>{
  try{await navigator.clipboard.writeText(el('draft').textContent);el('draft-message').textContent='Copied. Nothing has been sent.'}
  catch{const range=document.createRange();range.selectNodeContents(el('draft'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);el('draft-message').textContent='Press Ctrl+C or ⌘C to copy.'}
 };
 el('fetch').onclick=async()=>{
  const info=el('load-state'),list=el('public-list'),btn=el('fetch');
  btn.disabled=true;info.textContent='Checking GitHub…';list.replaceChildren();
  try{
   const r=await fetch('https://api.github.com/repos/dineshb007/workroom-tools/issues?state=open&per_page=30',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)});
   if(!r.ok)throw Error('Github unavailable');
   const items=(await r.json()).filter(o=>!o.pull_request&&Number.isSafeInteger(o.number)&&o.number>0&&typeof o.title==='string');
   for(const issue of items){
    const li=document.createElement('li'),a=document.createElement('a');
    a.href=base+'/'+issue.number;a.textContent='#'+issue.number+'  '+issue.title.slice(0,175);a.rel='noreferrer';li.append(a);list.append(li);
   }
   info.textContent=items.length?'Showing '+items.length+' open '+(items.length===1?'report.':'reports.'):'No open reports returned. You can share the first one below.';
  }catch{info.textContent='Couldn’t load the list. Use All public issues above or try again later.'}
  finally{btn.disabled=false}
 };
})();
