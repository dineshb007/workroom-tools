// Sample a single scene clock at a selectable number of frames per second.
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const canvas=$('scene'), frame=$('frame'), play=$('play'), sound=$('sound');
 const cuts=[...document.querySelectorAll('[data-at]')];
 const rates=[...document.querySelectorAll('[data-fps]')];
 const mark=document.querySelector('.zeus-title');
 const start=[0,2.05,4,4.56,7.2];
 const cues=[[.2,'storm'],[4.04,'strike'],[4.36,'idea'],[7.21,'throne']];
 const duration=9, music=window.ZeusAudio;
 let fps=30, tick=126, fresh=true, playing=false, audio=false, generation=0;
 let began, pending, film, chapter=-1;
 function draw(){
  const t=tick/fps;
  film.draw(t);
  mark.hidden=t<7.44;
  frame.value=tick;
  frame.setAttribute('aria-valuetext',t.toFixed(3)+' seconds at '+fps+' frames per second');
  $('counter').textContent=t.toFixed(3);
  const next=start.reduce((i,time,j)=>time<=t?j:i,0);
  if(chapter!==next){
   chapter=next;
   cuts.forEach((b,i)=>b.setAttribute('aria-pressed',i===next));
   $('chapter').textContent=cuts[next].lastChild.textContent.trim();
   $('action').textContent=cuts[next].dataset.caption;
  }
  $('back').disabled=!tick;
  $('step').disabled=tick===duration*fps;
  play.textContent=playing?'Pause':fresh?'Play scene':tick===duration*fps?'Replay':tick?'Resume':'Play scene';
  $('tap').textContent=play.textContent.replace(' scene','');
 }
 function mute(){
  generation++;
  music?.disable();
 }
 async function listen(){
  const token=++generation;
  if(await music?.enable()||token!==generation)return;
  sound.textContent='No audio';
  sound.setAttribute('aria-pressed','false');
  sound.disabled=true;audio=false;
 }
 function stop(){
  if(!playing)return;
  playing=false;
  cancelAnimationFrame(pending);
  if(audio)mute();
  draw();
 }
 function seek(n){
  stop();
  fresh=false;
  tick=Math.max(0,Math.min(duration*fps,n));
  draw();
 }
 function loop(now){
  if(!playing)return;
  const sec=Math.max(tick/fps,Math.min(duration,(now-began)/1000));
  const index=Math.floor(sec*fps);
  if(index!==tick){
   if(audio)for(const [at,name] of cues)if(tick/fps<at&&at<=index/fps)music.cue(name);
   tick=index;
   draw();
  }
  if(tick===duration*fps)stop();
  else pending=requestAnimationFrame(loop);
 }
 function rate(n){
  const time=tick/fps;
  fps=n;
  tick=Math.round(time*fps);
  if(playing)began=performance.now()-tick/fps*1000;
  frame.max=duration*fps;
  rates.forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.fps)===fps));
  $('interval').textContent='One step takes '+(fps===10?'100':'33.3')+' milliseconds.';
  draw();
 }
 function bind(){
  play.onclick=()=>{
   if(playing)return stop();
   if(fresh||tick>=duration*fps)tick=0;
   fresh=false;
   playing=true;
   began=performance.now()-tick/fps*1000;
   draw();
   if(audio)listen();
   pending=requestAnimationFrame(loop);
  };
  frame.oninput=()=>seek(frame.valueAsNumber);
  $('tap').onclick=play.onclick;
  $('back').onclick=()=>seek(tick-1);
  $('step').onclick=()=>seek(tick+1);
  for(const b of cuts)b.onclick=()=>seek(Math.round(Number(b.dataset.at)*fps));
  for(const b of rates)b.onclick=()=>rate(Number(b.dataset.fps));
  sound.onclick=()=>{
   audio=!audio;
   sound.textContent=audio?'Sound on':'Sound off';
   sound.setAttribute('aria-pressed',audio);
   if(!audio)mute();
   else if(playing)listen();
  };
  $('compare').onclick=()=>{
   stop();
   rate(10);
   seek(42);
   $('back').focus({preventScroll:true});
   canvas.closest('.theatre').scrollIntoView({block:'center',behavior:'instant'});
  };
  document.addEventListener('visibilitychange',()=>{ if(document.hidden)stop(); });
  window.addEventListener('pagehide',stop);
  document.addEventListener('keydown',e=>{ if(e.key==='Escape')stop(); });
  if('IntersectionObserver' in window){
   new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)stop();}).observe(canvas);
  }
  film.onchange=draw;
  const resize=()=>{film.resize();draw();};
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize',resize);
 }
 async function load(){
  try{
   if(!window.drawCourier||!canvas.getContext('2d'))throw Error();
   film=new window.Olympus(canvas);
   await film.load();
   bind();
   draw();
   $('film-status').hidden=true;
   document.querySelectorAll('.study button').forEach(b=>b.disabled=false);
   sound.disabled=!music;
   frame.disabled=false;
  }catch{
   $('film-status').textContent='The animation could not load. Reload to try again or read the story below.';
  }
 }
 load();
})();
