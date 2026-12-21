'use strict';
(()=>{
// Use the original string. Only the markers named on screen may be added.
const room = 'B-204: تم تغيير الغرفة.';
const first = 'غرفتك جاهزة.';
const second = 'استلم مفتاحك';
const variants = [
  {label:'Plain text',prefix:'',suffix:''},
  {label:'Start mark',prefix:'\u200f',suffix:''},
  {label:'Paired marks',prefix:'\u2067',suffix:'\u2069'}
];

function checkCaption(line) {
  if (typeof line!=='string' || !line.trim()) return 'Type one short Arabic caption.';
  if (line.length>240 || [...line].length>120) return 'Shorten the line to 120 characters or fewer.';
  if (/\p{Bidi_Control}/u.test(line)) return 'This line already contains a direction mark. Check a plain copy before adding more.';
  if (/[\p{Cc}\p{Cs}\u2028\u2029]/u.test(line)) return 'Use one line without tabs or control characters.';
  if (line.trim()!==line) return 'Remove spaces at the beginning or end.';
  if (/[<>{}\\&]/u.test(line)) return 'Use plain text. Leave out angle brackets, braces, backslashes and the ampersand for this test.';
  if (![...line].some(c=>/\p{Script=Arabic}/u.test(c) && /\p{Letter}/u.test(c))) return 'Include Arabic words in this test.';
  return '';
}

function assFile(cues,margin=10) {
  const header = [
    '[Script Info]', 'Title: Caption order comparison', 'ScriptType: v4.00+',
    'PlayResX: 1280', 'PlayResY: 720', 'WrapStyle: 0', 'ScaledBorderAndShadow: yes',
    'YCbCr Matrix: None', '', '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    'Style: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,'+margin+','+margin+',10,1',
    '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'
  ];
  const clock=i=>'0:00:'+String(i*4).padStart(2,'0')+'.00';
  return [...header,...cues.map((s,i)=>'Dialogue: 0,'+clock(i)+','+clock(i+1)+',Default,,0,0,0,,'+s),''].join('\n');
}

function comparison(line,format) {
  const error=checkCaption(line);
  if (error) throw Error(error);
  const copies=variants.map(({prefix,suffix})=>prefix+line+suffix);
  if (format==='ass') return assFile(copies);
  if (!['srt','vtt'].includes(format)) throw Error('Choose SRT, VTT or ASS.');
  const vtt=format==='vtt';
  const stamp=i=>'00:00:'+String(i*4).padStart(2,'0')+(vtt?'.':',')+'000';
  return (vtt?'WEBVTT\n\n':'')+copies.map((cue,i)=>
    (i+1)+'\n'+stamp(i)+' --> '+stamp(i+1)+'\n'+cue+'\n').join('\n');
}

function wrapExamples() {
  const pair=s=>variants[2].prefix+s+variants[2].suffix;
  return [first+' '+second, first+'\\N'+second, pair(first)+'\\N'+pair(second)];
}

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

})();
