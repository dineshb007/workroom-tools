'use strict';
(()=>{
const phrases=[{"text":"Please send two towels.","tokens":[["Please",8256],[" send",4952],[" two",1920],[" towels",59103],[".",13]]},{"text":"Please send 2 towels.","tokens":[["Please",8256],[" send",4952],[" ",220],["2",17],[" towels",59103],[".",13]]},{"text":"من فضلك أرسل منشفتين.","tokens":[["من",6131],[" فض",48461],["لك",6669],[" أ",1718],["رسل",170182],[" منش",157837],["فت",12917],["ين",2365],[".",13]]},{"text":"Good morning","tokens":[["Good",17212],[" morning",8709]]},{"text":"صباح الخير","tokens":[["ص",1321],["باح",48366],[" الخير",168477]]},{"text":"早上好","tokens":[["早",23724],["上",4286],["好",8061]]},{"text":"La habitación está lista.","tokens":[["La",4579],[" habitación",73281],[" está",5541],[" lista",15572],[".",13]]},{"text":"My room is","tokens":[["My",5444],[" room",3435],[" is",382]]},{"text":"My flight is","tokens":[["My",5444],[" flight",15243],[" is",382]]},{"text":"The sky is","tokens":[["The",976],[" sky",17307],[" is",382]]},{"text":"Ready","tokens":[["Ready",23837]]},{"text":"ready","tokens":[["ready",3662]]},{"text":" READY","tokens":[[" READY",156713]]}];
const get=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)];
const params=new URLSearchParams(location.search);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const walk=get('walk');
const options=[
 [['ready',64],['small',24],['quiet',12]],
 [['delayed',60],['early',25],['full',15]],
 [['blue',70],['clear',20],['grey',10]]
];
let prompt=0,step=0,playback=null;
const press=(attr,value)=>all('[data-'+attr+']').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset[attr]===value)));
function probabilities(){
 const t=Number(get('temperature').value);
 const weights=options[prompt].map(([,w])=>Math.pow(w/100,1/t));
 const sum=weights.reduce((a,b)=>a+b);
 return weights.map(w=>w/sum);
}
function distribution(){
 const probs=probabilities(),choices=options[prompt];
 get('degrees').textContent=Number(get('temperature').value).toFixed(1);
 all('#probabilities>div').forEach((row,i)=>{
  const name=choices[i][0];
  row.children[0].textContent=name;
  row.children[1].value=probs[i];row.children[1].setAttribute('aria-label','Chance of '+name);
  row.children[2].textContent=(probs[i]*100).toFixed(1)+'%';
  const token=all('.choice')[i];
  token.querySelector('.word').textContent=name;
  token.querySelector('.number').textContent=(probs[i]*100).toFixed(1)+'%';
 });
 get('sampled').textContent='';return probs;
}
function ending(i){
 const text=phrases[7+prompt].text,word=i===null?'…':options[prompt][i][0];
 const piece=document.createElement('b');piece.textContent=word;
 get('sentence').replaceChildren(text+' ',piece);
 all('.choice').forEach((item,j)=>item.classList.toggle('winner',i===j));
 get('flow-body').textContent=text+'. Possible next tokens include '+options[prompt].map(e=>e[0]).join(', ')+'.'+(i===null?'':' Selected '+word+'.');
}
function render(stage){
 step=stage;walk.dataset.stage=String(step);
 get('step-no').textContent='0'+(step+1)+' / 05';
 press('prompt',prompt);press('step',step);
 all('.stage').forEach((el,i)=>el.hidden=step!==i);
 get('prev').disabled=step===0;
 get('advance').textContent=step===4?'Start again ↺':'Next step →';
 get('chip-label').textContent=['Language model','Token IDs','Combine context','Score next token','Add one token'][step];
 const phrase=phrases[7+prompt];
 all('.piece').forEach((g,i)=>{
  g.querySelector('.word').textContent=phrase.tokens[i][0].trim();
  g.querySelector('.number').textContent=phrase.tokens[i][1];
 });
 ending(step===4?0:null);distribution();
 if(stage===4)stop();
}
function stop(){
 clearInterval(playback);playback=null;get('play').textContent='Play';
}
function advance(){
 render((step+1)%5);
}
get('play').onclick=()=>{
 if(playback){stop();return}
 if(step===4)render(0);
 get('play').textContent='Pause';
 playback=setInterval(advance,5200);
};
get('advance').onclick=()=>{stop();advance()};
get('prev').onclick=()=>{stop();render(Math.max(0,step-1))};
all('[data-step]').forEach(b=>b.onclick=()=>{stop();render(+b.dataset.step)});
all('[data-prompt]').forEach(b=>b.onclick=()=>{stop();prompt=+b.dataset.prompt;render(step)});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
function motion(){stop();document.documentElement.classList.toggle('less-motion',reduced.matches||params.get('reduce')==='1')}
reduced.addEventListener('change',motion);motion();
get('temperature').oninput=distribution;
get('another').onclick=()=>{
 stop();let draw=Math.random();
 const probs=probabilities();
 let i=0;
 while(i<2&&draw>probs[i]){draw-=probs[i];i++}
 render(4);ending(i);
 get('sampled').textContent=phrases[7+prompt].text+' '+options[prompt][i][0]+'. The same word may come up again.';
};
function split(){
 const phrase=phrases[+get('phrase').value];
 const box=get('pieces');box.replaceChildren();box.dir=phrase.text.startsWith('من')||phrase.text.startsWith('ص')?'rtl':'ltr';
 for (const [word,id] of phrase.tokens){
  const tile=document.createElement('div'),num=document.createElement('small'),part=document.createElement('bdi');
  part.textContent=word.replaceAll(' ','·');num.textContent=id;tile.append(part,num);box.append(tile);
 }
 get('token-count').textContent=phrase.tokens.length+(phrase.tokens.length===1?' token':' tokens')+' for this phrase.';
}
get('phrase').onchange=split;split();
let lanes=4,elapsed=0;
function hardware(){
 press('lanes',lanes);const done=elapsed*lanes;
 all('#tile-grid i').forEach((tile,i)=>tile.classList.toggle('done',i<done));
 get('ticks').textContent=done+' of 64 multiplications complete · '+elapsed+' of '+64/lanes+' steps';
 get('tick').disabled=done>=64;
}
all('[data-lanes]').forEach(b=>b.onclick=()=>{lanes=+b.dataset.lanes;elapsed=0;hardware()});
get('tick').onclick=()=>{elapsed++;hardware()};
get('reset-grid').onclick=()=>{elapsed=0;hardware()};hardware();
function measure(){
 const n=+get('weights').value,bits=+get('depth').value;
 get('billions').textContent=n;get('memory').textContent=n+' × '+bits+' ÷ 8 = '+n*bits/8+' GB';
}
get('weights').oninput=measure;get('depth').onchange=measure;measure();
all('[data-quiz]').forEach(b=>b.onclick=()=>{
 press('quiz',+b.dataset.quiz);
 get('quiz-reply').textContent=+b.dataset.quiz===1?'Exactly. A neat answer can send the request to the wrong team.':'Try again. Could a perfectly formatted answer still name the wrong team?';
});
const seconds=Number(params.get('t'));
render(Number.isFinite(seconds)?Math.max(0,Math.min(4,Math.floor(seconds/5.2))):0);
if(params.has('t')){
 document.documentElement.classList.add('seeking');
 for(const ani of walk.getAnimations({subtree:true})){ani.pause();ani.currentTime=Math.max(0,seconds%5.2)*1000}
}
window.__ready=true;

})();
