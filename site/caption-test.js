const pick=selector=>document.querySelector(selector);
const frames=[...document.querySelectorAll('.cap-frame')];
const keys=[...document.querySelectorAll('[data-cue]')];
function show(index) {
  frames.forEach((f,i)=>{
    f.hidden=i!==index;
    f.querySelector('h2').hidden=true;
    keys[i].setAttribute('aria-pressed',String(i===index));
  });
}
keys.forEach((button,i)=>button.addEventListener('click',()=>show(i)));
show(1);
pick('.cap-switch').hidden=false;

const input=pick('#cap-input');
const error=pick('#cap-error'),status=pick('#cap-status');
const actions=[...document.querySelectorAll('[data-format]')];
function validate() {
  status.textContent='';
  const message=checkCaption(input.value);
  error.textContent=message;
  input.setAttribute('aria-invalid',String(Boolean(message)));
  for(const button of actions) button.disabled=Boolean(message);
  return !message;
}
input.addEventListener('input',validate);
pick('#cap-reset').onclick=()=>{input.value=room;validate();input.focus()};
for (const button of actions) button.onclick=()=>{
  if (!validate())return;
  const type=button.dataset.format,name='caption-comparison.'+type;
  let url,anchor;
  try {
    const file=new Blob([comparison(input.value,type)],{type:(type==='vtt'?'text/vtt':'text/plain')+';charset=utf-8'});
    url=URL.createObjectURL(file);
    anchor=document.createElement('a');
    anchor.href=url;anchor.download=name;document.body.appendChild(anchor);anchor.click();
    status.textContent='Prepared '+name+'. Check the start, 4 seconds and 8 seconds.';
  } catch {
    status.textContent='Unable to prepare a download. Try the sample pack below.';
  } finally {
    anchor?.remove();
    if (url) setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
};
pick('#cap-maker').hidden=false;
validate();
