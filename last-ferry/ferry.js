const cues={"before":[{"n":1,"start":4,"end":6,"text":"Last ferry tonight."},{"n":2,"start":9,"end":11,"text":"Two tickets, please."},{"n":3,"start":22,"end":24,"text":"Look at the lights."},{"n":4,"start":28,"end":30,"text":"Almost home."},{"n":5,"start":41,"end":43,"text":"Good night."}],"after":[{"n":1,"start":4,"end":6,"text":"Last ferry tonight."},{"n":2,"start":9,"end":11,"text":"Two tickets, please."},{"n":3,"start":24,"end":26,"text":"Look at the lights."},{"n":4,"start":30,"end":32,"text":"Almost home."},{"n":5,"start":41,"end":43,"text":"Good night."}],"files":["1\n00:00:04,000 --> 00:00:06,000\nLast ferry tonight.\n\n2\n00:00:09,000 --> 00:00:11,000\nTwo tickets, please.\n\n3\n00:00:22,000 --> 00:00:24,000\nLook at the lights.\n\n4\n00:00:28,000 --> 00:00:30,000\nAlmost home.\n\n5\n00:00:41,000 --> 00:00:43,000\nGood night.\n","1\n00:00:04,000 --> 00:00:06,000\nLast ferry tonight.\n\n2\n00:00:09,000 --> 00:00:11,000\nTwo tickets, please.\n\n3\n00:00:24,000 --> 00:00:26,000\nLook at the lights.\n\n4\n00:00:30,000 --> 00:00:32,000\nAlmost home.\n\n5\n00:00:41,000 --> 00:00:43,000\nGood night.\n"]};
// Local file links can navigate away even when they have a download attribute.
if(location.protocol==='file:'){
 ['01-before.srt','02-after.srt'].forEach((name,i)=>{
  const link=document.querySelector('a[download="'+name+'"]');
  link.href=URL.createObjectURL(new Blob([cues.files[i]],{type:'application/x-subrip;charset=utf-8'}));
 });
}
const $=s=>document.querySelector(s);
const movie=$('video'),state=$('#state'),help=$('#instruction');
let version='before',selected=2,stop=null,whole=false;
const track=movie.addTextTrack('subtitles','Last Ferry','en');
function captions(){
 track.mode='hidden';
 while(track.cues?.length)track.removeCue(track.cues[0]);
 for(const cue of cues[version])track.addCue(new VTTCue(cue.start,cue.end,cue.text));
 track.mode='showing';
}
function select(){
 for(const [i,b] of Array.from($('#lines').children).entries())b.setAttribute('aria-pressed',String(i===selected));
 for(const v of ['before','after'])$('#'+v).classList.toggle('active',version===v);
 state.textContent=(version==='before'?'Before':'After')+' · '+(whole?'Full film':'Cue '+(selected+1));
}
function reset(){
 stop=null;whole=false;movie.pause();
}
function explain(){
 const original=cues.before[selected].start,good=cues.after[selected].start;
 return original===good?'Already on time. This line and the lamp both start at '+good+' seconds.':
 version==='before'?'The line starts at '+original+' seconds. The lamp lights up at '+good+'. The line is two seconds early.':
 'Now the line and the lamp both start at '+good+' seconds. The line still lasts two seconds.';
}
async function play(which,all=false){
 reset();version=which;whole=all;captions();select();
 const start=all?0:cues.before[selected].start-1;
 stop=all?null:cues.after[selected].end+.5;
 help.textContent=all?'Playing all five cues with the '+(version==='before'?'original':'corrected')+' timings.':explain();
 try{movie.currentTime=start;await movie.play()}
 catch(e){if(e.name!=='AbortError')help.textContent='Open last-ferry.mp4 with one of the two SRT files in a video player.'}
}
cues.before.forEach((original,i)=>{
 const fixed=cues.after[i],b=document.createElement('button');b.className='cue';
 for(const [tag,v] of [['span',original.text],['b',original.start+'s'],['b',fixed.start+'s']]){
  const el=document.createElement(tag);el.textContent=v;b.append(el)
 }
 b.setAttribute('aria-description','Cue '+(i+1)+'. Before, '+original.start+' seconds. After, '+fixed.start+' seconds.');
 b.onclick=()=>{reset();selected=i;select();movie.currentTime=original.start-1;help.textContent='Cue '+(i+1)+' selected. Play before or after to compare.'};
 $('#lines').append(b)
});
$('#before').onclick=()=>play('before');$('#after').onclick=()=>play('after');$('#full').onclick=()=>play(version,true);
function finish(){
 if(stop!==null&&movie.currentTime>=stop){stop=null;movie.pause()}
}
movie.addEventListener('play',()=>{
 if(stop===null&&!whole){
  whole=true;select();
  help.textContent='Playing the '+(version==='before'?'original':'corrected')+' subtitles. Pick a line to compare it.';
 }
});
movie.addEventListener('timeupdate',finish);
movie.addEventListener('error',()=>{help.textContent='Unzip the whole folder. Keep last-ferry.mp4 next to index.html.'});
captions();select();
function check(srt){
 const rows=srt.trim().split(/\r\n|\r|\n/).join('\n').split(/\n[ \t]*\n+/);
 if(rows.length!==5)return 'Choose the five-line Last Ferry exercise. This check only works with that file.';
 const ms=s=>s.split(/[:,.]/).map(Number).reduce((r,v,i)=>r*[1,60,60,1000][i]+v,0);
 for(const [i,block] of rows.entries()){
  const target=cues.after[i],lines=block.split('\n');
  if(/^\s*\d+\s*$/.test(lines[0]))lines.shift();
  const pair=/^(\d{2}:[0-5]\d:[0-5]\d[,.]\d{3})[ \t]+-->[ \t]+(\d{2}:[0-5]\d:[0-5]\d[,.]\d{3})$/.exec((lines.shift()||'').trim());
  const at='Cue '+(i+1);
  if(!pair)return at+' needs an SRT timing line. Try the original file as a starting point.';
  if(lines.join('\n').trim()!==target.text)return at+' has different words. Keep the five original lines in order.';
  const start=ms(pair[1]),end=ms(pair[2]),delta=start-target.start*1000;
  if(delta)return at+' starts '+Math.abs(delta)/1000+(Math.abs(delta)===1000?' second ':' seconds ')+(delta<0?'early':'late')+'. It should start at '+target.start+' seconds.';
  if(end-start!==2000)return at+' should last two seconds. It should end at '+target.end+' seconds.';
 }
 return 'All five lines match. Cues 3 and 4 moved two seconds later. The other three stayed in place.'
}
let reading=0;
$('#file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 const id=++reading;e.target.value='';
 let answer='Choose a small UTF-8 SRT from this exercise.';
 if(f.size<=16384)try{answer=check(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()))}catch{}
 if(id===reading)$('#answer').textContent=answer
};
