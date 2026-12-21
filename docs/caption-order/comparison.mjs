// Use the original string. Only the markers named on screen may be added.
export const room = 'B-204: تم تغيير الغرفة.';
export const first = 'غرفتك جاهزة.';
export const second = 'استلم مفتاحك';
export const variants = [
  {label:'Plain text',prefix:'',suffix:''},
  {label:'Start mark',prefix:'\u200f',suffix:''},
  {label:'Paired marks',prefix:'\u2067',suffix:'\u2069'}
];

export function checkCaption(line) {
  if (typeof line!=='string' || !line.trim()) return 'Type one short Arabic caption.';
  if (line.length>240 || [...line].length>120) return 'Shorten the line to 120 characters or fewer.';
  if (/\p{Bidi_Control}/u.test(line)) return 'This line already contains a direction mark. Check a plain copy before adding more.';
  if (/[\p{Cc}\p{Cs}\u2028\u2029]/u.test(line)) return 'Use one line without tabs or control characters.';
  if (line.trim()!==line) return 'Remove spaces at the beginning or end.';
  if (/[<>{}\\&]/u.test(line)) return 'Use plain text. Leave out angle brackets, braces, backslashes and the ampersand for this test.';
  if (![...line].some(c=>/\p{Script=Arabic}/u.test(c) && /\p{Letter}/u.test(c))) return 'Include Arabic words in this test.';
  return '';
}

export function assFile(cues,margin=10) {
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

export function comparison(line,format) {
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

export function wrapExamples() {
  const pair=s=>variants[2].prefix+s+variants[2].suffix;
  return [first+' '+second, first+'\\N'+second, pair(first)+'\\N'+pair(second)];
}
