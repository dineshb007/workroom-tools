'use strict';
(()=>{
function sample(tool) {
 return Object.fromEntries(tool.fields.map(([key,,,value])=>[key,value]));
}
function evaluate(tool,input) {
 if(!input || Array.isArray(input) || typeof input!=='object')throw Error('Give one object of named inputs.');
 const values={};
 for(const [key,label,type,,lo,hi] of tool.fields){
  let s=input[key];
  if(!Object.hasOwn(input,key)||!['string','number'].includes(typeof s)||!String(s).trim())throw Error('Enter a value for '+label+'.');
  s=String(s);
  // Tabs at the edges of a table can represent empty cells.
  if(tool.id!=='sheet-to-json')s=s.trim();
  if(type==='number'||type==='int'){
   if(!/^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[Ee][+-]?\d+)?$/.test(s))throw Error('Use a number for '+label+'.');
   const n=Number(s);
   if(!Number.isFinite(n)||n<lo||n>hi||(type==='int'&&!Number.isSafeInteger(n)))throw Error(label+' needs a '+(type==='int'?'whole number':'number')+' between '+lo+' and '+hi+'.');
   values[key]=n;
  }else{
   if(type==='select'&&!lo.includes(s))throw Error('Choose one of the listed options for '+label+'.');
   if(type==='date'&&(!/^(?:19\d\d|20\d\d|21\d\d)-\d\d-\d\d$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s))throw Error('Use a real date between 1900 and 2199.');
   if(type==='time'&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Use a time such as 14:30.');
   if(s.includes('\u0000')||s.length>(type==='textarea'?30000:300)||(type!=='textarea'&&/[\r\n]/.test(s)))throw Error('Check the length or line breaks in '+label+'.');
   values[key]=s;
  }
 }
 for(const key of Object.keys(input))if(!Object.hasOwn(values,key))throw Error('An input name was not recognised. Check the example.');
 const result=tool.run(values);
 if(!result||typeof result!=='object'||Array.isArray(result)||!Object.keys(result).length||
     Object.values(result).some(v=>typeof v!=='string'&&!Number.isFinite(v)))throw Error('Check the inputs. This combination has no usable result.');
 return result;
}

const rates = { '23.976': 24000 / 1001, '24': 24, '25': 25, '29.97': 30000 / 1001, '30': 30, '50': 50, '59.94': 60000 / 1001, '60': 60, '100': 100, '119.88': 120000 / 1001, '120': 120, '240': 240 };
const fpsOptions = Object.keys(rates).sort((a, b) => Number(a) - Number(b));
const round = (n, places = 3) => Number(n.toFixed(places));
const pad = n => String(n).padStart(2, '0');
function clock(seconds) {
  const h = Math.floor(seconds / 3600);
  return (h ? pad(h) + ':' : '') + pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60);
}
function rows(input, max = 200) {
  const lines = input.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (!lines.length || lines.length > max) throw Error(`Enter 1 to ${max} non-empty lines.`);
  return lines;
}
function timedLines(input, duration) {
  return rows(input).map((line, i) => {
    const match = line.match(/^(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)\s+(.+)$/);
    if (!match || match[4].length > 240) throw Error(`Line ${i + 1} needs MM:SS or HH:MM:SS and up to 240 characters of text.`);
    const at = Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
    if (at >= duration) throw Error(`Line ${i + 1} starts at or beyond the end of the video.`);
    return { at, text: match[4] };
  });
}

const family = [
  {
    id: 'video-frame-timecode', title: 'Frame number to timecode',
    summary: 'Find the exact timecode for a frame on a timeline that starts at zero, including drop-frame sequences.',
    prompt: 'I need the timecode for frame 107892 on a 29.97 drop-frame timeline starting at frame zero.',
    fields: [['frame', 'Frame number, starting at 0', 'int', 107892, 0, 5183999], ['mode', 'Timecode rate', 'select', '29.97 DF', ['23.976 NDF', '24 NDF', '25 NDF', '29.97 NDF', '29.97 DF', '30 NDF', '50 NDF', '59.94 NDF', '59.94 DF', '60 NDF']]],
    steps: ['Use the zero-based frame number and check whether the sequence uses drop-frame (DF) numbering.', 'For DF, skip two labels at 29.97 or four at 59.94 each minute except every tenth minute. Keep the picture frames.', 'Find the label in the editor and compare it with the elapsed time, especially on a non-drop (NDF) timeline.'],
    limit: 'Assumes constant frame rate, zero start and less than one timecode day. Fractional rates use the 1001 denominator.',
    example: ['Timecode', '01:00:00;00'],
    run({ frame, mode }) {
      const [rate, format] = mode.split(' ');
      const nominal = Math.round(rates[rate]);
      const skip = format === 'DF' ? nominal / 15 : 0;
      const minute = nominal * 60 - skip;
      const block = minute * 10 + skip;
      if (frame >= 144 * block) throw Error('Choose a frame before the timecode rolls over at 24 hours.');
      const partial = Math.max(0, Math.floor((frame % block - skip) / minute));
      const skipped = skip * (Math.floor(frame / block) * 9 + partial);
      const label = frame + skipped;
      const seconds = Math.floor(label / nominal);
      return { 'Timecode': clock(seconds).padStart(8, '00:') + (skip ? ';' : ':') + pad(label % nominal), 'Elapsed seconds': round(frame / rates[rate], 6), 'Skipped labels': skipped };
    }
  },
  {
    id: 'video-conform-duration', title: 'Slow motion clip length',
    summary: 'Check how long a high-speed shot will run when you play every captured frame once in the edit.',
    prompt: 'I have 600 frames shot at 100 fps. How long will they play at 25 fps and what speed percentage matches that?',
    fields: [['frames', 'Captured frames', 'int', 600, 1, 50000000], ['source', 'Capture rate in fps', 'select', '100', fpsOptions], ['target', 'Playback rate in fps', 'select', '25', fpsOptions]],
    steps: ['Check the actual capture rate and the number of recorded frames.', 'Divide the frame count by the playback rate. Divide playback rate by capture rate for the speed setting.', 'Compare this duration with the available space in the edit before conforming the clip.'],
    limit: 'Assumes one playback frame per captured frame. Check attached sound and whether the camera has already applied slow motion.',
    example: ['Playback seconds', '24'],
    run({ frames, source, target }) {
      const speed = rates[target] / rates[source];
      return { 'Playback seconds': round(frames / rates[target], 5), 'Recorded seconds': round(frames / rates[source], 5), 'Speed setting': round(speed * 100, 5) + '%', 'Playback': speed === 1 ? 'Original speed' : speed < 1 ? 'Slower' : 'Faster' };
    }
  },
  {
    id: 'video-edit-handles', title: 'Shot handle checker',
    summary: 'Check whether a source clip has enough spare frames before and after a shot for a VFX handover.',
    prompt: 'I need 12 extra frames at each end of frames 1009 to 1080. My available source runs from 1001 to 1100 inclusive.',
    fields: [['first', 'First source frame', 'int', 1001, 0, 99999999], ['last', 'Last source frame', 'int', 1100, 0, 99999999], ['start', 'First frame in edit', 'int', 1009, 0, 99999999], ['end', 'Last frame in edit', 'int', 1080, 0, 99999999], ['extra', 'Handle frames at each end', 'int', 12, 0, 100000]],
    steps: ['Copy the first and last frame numbers, including both end frames in each range.', 'Extend both sides by the requested handle length and stop at the source limits.', 'Send the available range and flag any missing handles before the artist starts work.'],
    limit: 'Use source frame numbers throughout. A retimed shot needs a separate check against the original footage.',
    example: ['Missing head frames', '4'],
    run({ first, last, start, end, extra }) {
      if (!(first <= start && start <= end && end <= last)) throw Error('Put both ranges in order and keep the edit inside the source.');
      const a = Math.max(first, start - extra), b = Math.min(last, end + extra);
      return { 'Available range': `${a}–${b}`, 'Frames to send': b - a + 1, 'Missing head frames': extra - (start - a), 'Missing tail frames': extra - (b - end) };
    }
  },
  {
    id: 'video-render-gaps', title: 'Missing render frame finder',
    summary: 'Paste numbered image filenames to find gaps in a render, including missing frames at either end.',
    prompt: 'I expected frames 1001 through 1006. My folder has shot.1001.exr, shot.1003.exr, shot.1004.exr and shot.1006.exr. What needs rendering?',
    fields: [['first', 'Expected first frame', 'int', 1001, 0, 99999999], ['last', 'Expected last frame', 'int', 1006, 0, 99999999], ['files', 'One numbered filename per line', 'textarea', 'shot.1001.exr\nshot.1003.exr\nshot.1004.exr\nshot.1006.exr']],
    steps: ['Paste filenames from a single image sequence with the frame digits immediately before the extension.', 'Read the final run of digits in each name. Compare the sorted numbers with the full expected range.', 'Queue the missing ranges and check any duplicate frame numbers in the folder.'],
    limit: 'Checks filenames only. Use a single prefix and extension, then inspect the rendered images for damaged files.',
    example: ['Missing frames', '2'],
    run({ first, last, files }) {
      if (first > last) throw Error('Put the expected frame range in ascending order.');
      let pattern;
      const seen = new Set(), duplicates = new Set(), gaps = [];
      for (const file of rows(files, 1500)) {
        if (file.length > 255) throw Error('Use filenames up to 255 characters long.');
        const m = file.match(/^([^/\\]*?)(\d+)\.([a-zA-Z0-9]{1,10})$/);
        if (!m || m[2].length > 12) throw Error('Use plain filenames ending in a frame number and extension, such as shot.1001.exr.');
        const name = m[1] + '.' + m[3].toLowerCase();
        if (pattern !== undefined && pattern !== name) throw Error('Paste one sequence with the same prefix and extension.');
        pattern = name;
        const n = Number(m[2]);
        if (n < first || n > last) throw Error(`Frame ${n} lies outside the expected range.`);
        if (seen.has(n)) duplicates.add(n);
        seen.add(n);
      }
      let next = first;
      for (const n of [...seen, last + 1].sort((a, b) => a - b)) {
        if (n > next) gaps.push(n === next + 1 ? String(next) : `${next}–${n - 1}`);
        next = n + 1;
      }
      return { 'Missing frames': last - first + 1 - seen.size, 'Render these frames': gaps.join(', ') || 'None', 'Unique frames found': seen.size, 'Repeated frame numbers': [...duplicates].join(', ') || 'None' };
    }
  },
  {
    id: 'video-chapter-list', title: 'YouTube chapter list checker',
    summary: 'Check chapter starts and durations, including the last section, and copy the formatted list into a video description.',
    prompt: 'My 145-second video starts with 00:00 Intro, 00:20 Recording and 01:35 Final mix. I need a chapter list and the length of each section.',
    fields: [['seconds', 'Video length in whole seconds', 'int', 145, 30, 359999], ['lines', 'Start time and title per line', 'textarea', '00:00 Intro\n00:20 Recording\n01:35 Final mix']],
    steps: ['Enter the final video duration and at least three timestamped titles in playback order.', 'Start at zero and check for at least ten seconds between starts and from the last start to the end.', 'Paste the formatted list into the video description and check chapter playback.'],
    limit: 'Checks the timing rules for manual chapters. Channel eligibility and publishing settings can still affect display.',
    example: ['Chapters', '3'],
    run({ seconds, lines }) {
      const list = timedLines(lines, seconds);
      if (list.length < 3 || list[0].at !== 0) throw Error('Start at 00:00 and enter at least three chapters.');
      const lengths = list.map(({ at, text }, i) => {
        const length = (list[i + 1]?.at ?? seconds) - at;
        if (length < 10) throw Error(`Chapter ${i + 1} needs at least 10 seconds before the next chapter or the video end.`);
        return `${clock(length)}  ${text}`;
      });
      return { 'Description text': list.map(({ at, text }) => clock(at) + ' ' + text).join('\n'), 'Chapters': list.length, 'Section lengths': lengths.join('\n') };
    }
  },
  {
    id: 'video-review-notes', title: 'Video review note organiser',
    summary: 'Put feedback from several reviewers into playback order and highlight moments with more than one note.',
    prompt: 'I have three notes on a 90-second cut. At 00:42 Jo wants a wider shot, at 00:07 Sam spotted a typo and at 00:42 Oli wants to keep the close-up.',
    fields: [['seconds', 'Cut length in whole seconds', 'int', 90, 1, 359999], ['notes', 'Timestamp and comment per line', 'textarea', '00:42 Jo wants a wider shot\n00:07 Sam spotted a typo\n00:42 Oli wants to keep the close-up']],
    steps: ['Collect comments against one version of the film and put a timestamp before each note.', 'Sort by playback time and group every note at the same second without discarding repeated comments.', 'Read the grouped notes together and confirm conflicting requests before making a cut.'],
    limit: 'Works at whole-second precision. Notes from different cut versions may point to different shots.',
    example: ['Moments to review', '2'],
    run({ seconds, notes }) {
      const items = timedLines(notes, seconds).sort((a, b) => a.at - b.at);
      const groups = new Map();
      for (const { at, text } of items) {
        if (!groups.has(at)) groups.set(at, []);
        groups.get(at).push(text);
      }
      return { 'Review list': [...groups].map(([at, texts]) => clock(at) + '\n• ' + texts.join('\n• ')).join('\n\n'), 'Moments to review': groups.size, 'Multiple comments at': [...groups].filter(([, v]) => v.length > 1).map(([at]) => clock(at)).join(', ') || 'None', 'Total comments': items.length };
    }
  },
  {
    id: 'video-export-budget', title: 'Video export bitrate budget',
    summary: 'Work backwards from an upload size limit to an average video bitrate after allowing for audio and file overhead.',
    prompt: 'I need a 120-second edit under 50 MB. I want 128 kbps audio and a 4% reserve. What average video bitrate can I try?',
    fields: [['cap', 'File size limit in MB', 'number', 50, 0.1, 1000000], ['seconds', 'Runtime in seconds', 'number', 120, 1, 360000], ['audio', 'All audio tracks combined in kbps', 'int', 128, 0, 100000], ['reserve', 'Space to leave unused in per cent', 'number', 4, 0, 50]],
    steps: ['Use the final runtime, decimal megabytes and the combined bitrate for every audio track.', 'Reserve the chosen percentage, divide the remaining kilobits by runtime, subtract audio and round down.', 'Enter the video rate in average bitrate mode and check the actual export size before uploading.'],
    limit: 'Encoder variation, container data and extra tracks can change the size. This estimate cannot guarantee that the upload will fit.',
    example: ['Average video rate in kbps', '3072'],
    run({ cap, seconds, audio, reserve }) {
      const kbps = Math.floor(cap * 80 * (100 - reserve) / seconds) - audio;
      if (kbps < 1) throw Error('There is no room for video at 1 kbps or above. Increase the size limit or reduce runtime, audio or reserve.');
      return { 'Average video rate in kbps': kbps, 'Video rate in Mbps': kbps / 1000, 'Estimated media in MB': round((kbps + audio) * seconds / 8000, 4), 'Reserved space in MB': round(cap * reserve / 100, 4) };
    }
  },
  {
    id: 'video-shutter-angle', title: 'Shutter angle to exposure',
    summary: 'Translate a shutter angle into a shutter speed when changing frame rate or matching two video cameras.',
    prompt: 'I am filming at 50 fps with a 180 degree shutter angle. What shutter speed should I dial into my second camera?',
    fields: [['rate', 'Frame rate in fps', 'select', '50', fpsOptions], ['angle', 'Shutter angle in degrees', 'number', 180, 0.1, 360]],
    steps: ['Check the camera recording rate and the angle used on the reference shot.', 'Multiply the duration of one frame by the shutter angle divided by 360.', 'Select the nearest available shutter speed and shoot a test under the actual lighting.'],
    limit: 'Camera rounding and artificial light flicker can affect the result. Check motion blur in a short test clip.',
    example: ['Equivalent shutter speed', '1/100 s'],
    run({ rate, angle }) {
      const exposure = angle / (360 * rates[rate]);
      return { 'Equivalent shutter speed': '1/' + round(1 / exposure, 3) + ' s', 'Exposure in ms': round(1000 * exposure, 6), 'Frame duration in ms': round(1000 / rates[rate], 6) };
    }
  },
  {
    id: 'video-slate-selects', title: 'Slate and take shortlist',
    summary: 'Turn script notes into an editor’s pick list and flag shots that have no preferred take or too many picks.',
    prompt: 'I marked 4A take 1 backup and take 2 pick, 4B take 1 reject and 4C take 3 pick. Which shots still need a decision?',
    fields: [['takes', 'One row per take using shot | take | pick, backup or reject', 'textarea', '4A | 1 | backup\n4A | 2 | pick\n4B | 1 | reject\n4C | 3 | pick']],
    steps: ['Give every setup a distinct shot code and record one decision against each take number.', 'Group takes by shot and count the preferred takes. Keep backups separate.', 'Send the picks to the editor and resolve any shot with no pick or several picks.'],
    limit: 'Shot codes ignore letter case. Include the camera or roll in the code if different cameras share take numbers.',
    example: ['Shots needing a decision', '4B (no pick)'],
    run({ takes }) {
      const shots = new Map(), picks = [], backups = [], pending = [];
      for (const line of rows(takes, 500)) {
        const match = line.match(/^([A-Za-z0-9][A-Za-z0-9._-]{0,39})\s*\|\s*(\d{1,4})\s*\|\s*(pick|backup|reject)$/i);
        if (!match || !Number(match[2])) throw Error('Use a shot code, take number from 1 to 9999 and decision, such as 4A | 1 | pick.');
        const id = match[1].toUpperCase(), number = Number(match[2]), status = match[3].toLowerCase();
        if (!shots.has(id)) shots.set(id, new Map());
        if (shots.get(id).has(number)) throw Error(`Check the repeated entry for ${id} take ${number}.`);
        shots.get(id).set(number, status);
      }
      for (const [id, entries] of shots) {
        let count = 0;
        for (const [number, status] of entries) {
          const name = id + ' take ' + number;
          if (status === 'pick') { picks.push(name); count++; }
          if (status === 'backup') backups.push(name);
        }
        if (count !== 1) pending.push(id + (count ? ' (multiple picks)' : ' (no pick)'));
      }
      return { 'Preferred takes': picks.join('\n') || 'None', 'Shots needing a decision': pending.join('\n') || 'None', 'Backups': backups.join('\n') || 'None', 'Shots logged': shots.size };
    }
  },
  {
    id: 'video-montage-timing', title: 'Fit stills to music',
    summary: 'Make a stills montage end on the music cue by distributing whole frames and accounting for overlapping dissolves.',
    prompt: 'I need 12 pictures to fill 30 seconds at 25 fps. I want a 6-frame overlap between adjacent pictures. How long should each clip be?',
    fields: [['count', 'Pictures', 'int', 12, 2, 10000], ['seconds', 'Music length in seconds', 'number', 30, 0.01, 86400], ['rate', 'Timeline rate in fps', 'select', '25', fpsOptions], ['overlap', 'Overlapping frames per join', 'int', 6, 0, 10000]],
    steps: ['Count the pictures and measure the target duration between the two music cues.', 'Round to the nearest timeline frame and add one overlap per join. Spread any leftover frames across the first pictures.', 'Set the clip lengths, overlap each pair once and check the final frame against the music.'],
    limit: 'Assumes overlaps shorten the sequence and each picture has at least one solo frame. Set overlap to zero for fixed-length transitions.',
    example: ['Base frames per picture', '68'],
    run({ count, seconds, rate, overlap }) {
      const frames = Math.round(seconds * rates[rate]), total = frames + (count - 1) * overlap;
      const base = Math.floor(total / count), extra = total % count;
      const shortestMiddle = base + (extra === count - 1 ? 1 : 0);
      if (base <= overlap || (count > 2 && shortestMiddle <= 2 * overlap)) throw Error('Shorten the overlap, use fewer pictures or increase the runtime to give each picture a solo frame.');
      return { 'Base frames per picture': base, 'Length adjustments': extra ? `Use ${base + 1} frames for the first ${extra} and ${base} for the remaining ${count - extra}.` : 'Use the base length for every picture.', 'Total overlap in frames': (count - 1) * overlap, 'Final frame count': frames, 'Final seconds': round(frames / rates[rate], 6) };
    }
  }
];

const one=s=>document.querySelector(s);
const tool=family.find(t=>t.id===one('#quick').dataset.tool),form=one('#quick');
const fieldFor=key=>form.elements.namedItem(key);
const message=one('#notification'),results=one('#results'),before=one('#before-run');
let last=null;
function reset(){
 results.hidden=true; before.hidden=false; message.textContent='';last=null;
 one('#values').replaceChildren();
 one('#sheet-map')?.replaceChildren();
 one('#folded')?.remove();
 one('#copy-output').value='';one('#copy-output').hidden=true;
 one('#result-status').textContent='';
}
function show(data){
 const entries=Object.entries(data);
 const frag=document.createDocumentFragment();
 for(const [label,val] of entries){
  const term=document.createElement('dt'),def=document.createElement('dd');
  term.textContent=label;def.textContent=val;frag.append(term,def);
 }
 one('#values').replaceChildren(frag);last=data; before.hidden=true;results.hidden=false;
 one('#result-title').focus({preventScroll:true});
 if(window.matchMedia('(max-width:850px)').matches||results.getBoundingClientRect().top<0)results.scrollIntoView({block:'start'});
}
function run(){
 reset();
 if(!form.reportValidity())return;
 try{
  const input=Object.fromEntries(new FormData(form));
  const data=evaluate(tool,input);
  if(tool.draw)tool.draw(input,data);
  show(data);
  message.textContent='Ready. Check your result below.';
 }catch(e){message.textContent=e.message;message.focus();}
}
form.oninput=reset;
form.onsubmit=e=>{e.preventDefault();run()};
for(const el of document.querySelectorAll('[data-example]'))el.onclick=()=>{
 for(const [key,value] of Object.entries(sample(tool)))fieldFor(key).value=value;
 run();
};
one('#clear').onclick=()=>{
 form.reset(); reset();
 for(const [key] of tool.fields)fieldFor(key).value='';
 fieldFor(tool.fields[0][0]).focus();
};
function asText(data){return Object.entries(data).map(([key,value])=>key+'\n'+value).join('\n\n')}
one('#copy').onclick=async()=>{
 if(!last)return;
 const snapshot=last,value=asText(last);
 try{
  await navigator.clipboard.writeText(value);
  if(last===snapshot)one('#result-status').textContent='Copied.';
 }catch{
  if(snapshot!==last)return;
  const ta=one('#copy-output');
  ta.hidden=false;ta.value=value;ta.focus();ta.select();
  one('#result-status').textContent='Press Ctrl+C or ⌘C to copy.';
 }
};
function download(data,ext){
 const url=URL.createObjectURL(new Blob([data+'\n'],{type:ext==='json'?'application/json':'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=tool.id+'.'+ext;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
}
one('#save').onclick=()=>{if(last)download(tool.title+'\n\n'+asText(last)+'\n\n'+tool.limit,'txt')};
one('#save-json').onclick=()=>{if(last)download(tool.id==='sheet-to-json'?last.JSON:JSON.stringify(last,null,2),'json')};
one('#print').onclick=()=>window.print();
window.addEventListener('pageshow',e=>{if(e.persisted)reset()});

})();
(() => {
  const strip = document.querySelector('.kit-line');
  const url = document.querySelector('link[rel="canonical"]')?.href;
  if (!strip || !url) return;

  const button = document.createElement('button');
  const note = document.createElement('span');
  button.type = 'button';
  button.id = 'copy-link';
  button.className = 'outline';
  button.textContent = 'Copy tool link';
  note.id = 'link-status';
  note.setAttribute('role', 'status');
  strip.append(button, note);
  button.addEventListener('click', async () => {
    note.replaceChildren();
    try {
      // Only the published address. Never copy file paths, form entries or query strings.
      await navigator.clipboard.writeText(url);
      note.textContent = 'Tool link copied. Your data stays here.';
    } catch {
      const box = document.createElement('input');
      box.setAttribute('aria-label', 'Public tool link');
      box.readOnly = true;
      box.value = url;
      note.append('Choose Copy on your device. ', box);
      box.select();
    }
  });
})();
