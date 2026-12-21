(() => {
 const id=k=>document.getElementById(k);
 const slider=id('boundary'),exact=id('exact'),gap=id('difference');
 const format=n=>n.toLocaleString('en-GB')+' ms';
 function draw(){
   const end=slider.valueAsNumber;
   const start=exact.checked?end:Math.round(end/10)*10;
   const delta=start-end;
   const x=t=>80+(t-2650)*32;
   id('end-time').textContent=format(end);
   id('join-time').textContent=format(start);
   slider.setAttribute('aria-valuetext',format(end));
   id('early-cue').setAttribute('width',x(end));
   id('late-cue').setAttribute('x',x(start));
   id('late-cue').setAttribute('width',480-x(start));
   gap.setAttribute('x',x(Math.min(start,end)));
   gap.setAttribute('width',Math.abs(delta)*32);
   gap.setAttribute('fill',delta<0?'#ff5728':'none');
   gap.setAttribute('stroke',delta>0?'#151513':'none');
   gap.setAttribute('stroke-width','4');
   gap.setAttribute('stroke-dasharray','4 6');
   id('join-result').textContent=delta?format(Math.abs(delta))+(delta<0?' overlap':' gap'):'Both cues meet exactly.';
 }
 slider.oninput=exact.onchange=draw;
 window.addEventListener('pageshow',draw);
 draw();
})();
