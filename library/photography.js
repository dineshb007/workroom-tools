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

const round = (n, places = 3) => Number(n.toFixed(places));
function shutter(text) {
  const fraction = text.match(/^1\/(\d{1,6}(?:\.\d{1,3})?)$/);
  const seconds = fraction ? 1 / Number(fraction[1]) : /^\d{1,4}(?:\.\d{1,6})?$/.test(text) ? Number(text) : 0;
  if (seconds < 0.000001 || seconds > 3600) throw Error('Enter a shutter time from 0.000001 to 3600 seconds, such as 1/125 or 0.5.');
  return seconds;
}
function speed(seconds) {
  return seconds <= 0.5 ? '1/' + round(1 / seconds, 3) + ' s' : round(seconds, 6) + ' s';
}
function lines(input, max) {
  const entries = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (!entries.length || entries.length > max) throw Error(`Enter 1 to ${max} non-empty lines.`);
  return entries;
}
function asSeconds(day, time) {
  if (!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)) throw Error('Enter each clock reading in 24-hour HH:MM:SS format.');
  return Date.parse(day + 'T' + time + 'Z') / 1000;
}
function duration(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
}

const family = [
  {
    id: 'photo-nd-filter-time', title: 'ND filter exposure time',
    summary: 'Turn a test shot without a filter into a starting exposure for a long photograph of moving water or clouds.',
    prompt: 'I metered a waterfall at 1/125 second. I want to add a ten-stop neutral density filter and leave aperture and ISO unchanged.',
    fields: [['base', 'Unfiltered shutter time in seconds', 'text', '1/125'], ['stops', 'Filter strength in stops', 'number', 10, 0, 20]],
    steps: ['Meter the scene without the filter and note the shutter time. Use the filter strength in stops.', 'Double the exposure time for every stop of light lost, leaving aperture and ISO unchanged.', 'Set the nearest available shutter time and check the histogram after a test exposure.'],
    limit: 'Actual filter density and changing light affect exposure. Check the markings as a filter factor of 1000 is about ten stops.',
    example: ['Filtered exposure in seconds', '8.192'],
    run({ base, stops }) {
      const factor = 2 ** stops, seconds = shutter(base) * factor;
      return { 'Filtered exposure in seconds': round(seconds, 8), 'Shutter setting': speed(seconds), 'Exposure multiplier': round(factor, 5), 'Whole minutes and remaining seconds': Math.floor(seconds / 60) + ' min ' + round(seconds % 60, 8) + ' s' };
    }
  },
  {
    id: 'photo-time-lapse-session', title: 'Time-lapse capture planner',
    summary: 'Work out the shot count and time on location for a finished time-lapse, including the final exposure.',
    prompt: 'I want a 12-second time-lapse at 25 fps. Each shot takes 2 seconds and starts 5 seconds after the previous start. Each file is about 28 MB.',
    fields: [['length', 'Finished clip in whole seconds', 'int', 12, 1, 3600], ['fps', 'Playback frames per second', 'int', 25, 1, 240], ['interval', 'Seconds between exposure starts', 'number', 5, 0.01, 86400], ['exposure', 'Shutter time in seconds', 'text', '2'], ['megabytes', 'Average MB per photo', 'number', 28, 0.001, 5000]],
    steps: ['Choose the finished duration, playback rate and interval from the start of one exposure to the start of the next.', 'Multiply seconds by frame rate. Count one fewer interval than shots and add the last exposure.', 'Check that the camera can write each file within the interval and leave room for extra frames.'],
    limit: 'Assumes every frame is used. Camera write speed, long exposure noise reduction and start delays can change the capture schedule.',
    example: ['Time on location in seconds', '1497'],
    run({ length, fps, interval, exposure, megabytes }) {
      const frames = length * fps, seconds = shutter(exposure);
      if (seconds > interval) throw Error('The exposure exceeds the interval between shot starts.');
      const onSite = round((frames - 1) * interval + seconds, 6);
      return { 'Photos needed': frames, 'Time on location in seconds': onSite, 'Hours, minutes and seconds rounded up': duration(Math.ceil(onSite)), 'Gap after each exposure in seconds': round(interval - seconds, 6), 'Estimated storage in GB': round(frames * megabytes / 1000, 6) };
    }
  },
  {
    id: 'photo-lens-framing', title: 'Lens framing at distance',
    summary: 'Check whether a group or backdrop will fit the frame with a chosen lens, camera orientation and shooting distance.',
    prompt: 'I have a 50 mm lens on a 36 × 24 mm sensor in landscape orientation. What width and height can I fit from 5 metres away?',
    fields: [['width', 'Sensor width in mm before rotation', 'number', 36, 1, 200], ['height', 'Sensor height in mm before rotation', 'number', 24, 1, 200], ['lens', 'Actual focal length in mm', 'number', 50, 1, 2000], ['distance', 'Distance to subject in metres', 'number', 5, 0.05, 100000], ['orientation', 'Camera position', 'select', 'Landscape', ['Landscape', 'Portrait']]],
    steps: ['Use the active sensor dimensions, actual lens focal length and distance to the centre of the subject.', 'Swap the sensor sides for portrait orientation. Multiply each side by the distance and divide by the focal length.', 'Compare the estimated coverage with the subject dimensions and allow for movement and final cropping.'],
    limit: 'An approximate rectilinear lens model for subjects well beyond the focal length. Distortion and focus breathing can change framing.',
    example: ['Frame width in metres', '3.6'],
    run({ width, height, lens, distance, orientation }) {
      if (width < height) throw Error('Enter the longer sensor side as width before choosing the camera position.');
      if (distance * 1000 < lens * 10) throw Error('For close-ups below ten focal lengths, measure coverage with a test frame.');
      const [w, h] = orientation === 'Portrait' ? [height, width] : [width, height];
      const angle = side => round(2 * Math.atan(side / (2 * lens)) * 180 / Math.PI, 4);
      return { 'Frame width in metres': round(distance * w / lens, 5), 'Frame height in metres': round(distance * h / lens, 5), 'Horizontal angle in degrees': angle(w), 'Vertical angle in degrees': angle(h) };
    }
  },
  {
    id: 'photo-focus-depth', title: 'Depth of field limits',
    summary: 'Estimate the nearest and farthest distances that will look sharp before choosing where to focus a portrait or landscape.',
    prompt: 'I am focusing 3 metres away with a 50 mm lens at f/4. With a 0.03 mm circle of confusion, how far does acceptable sharpness extend?',
    fields: [['lens', 'Focal length in mm', 'number', 50, 1, 2000], ['aperture', 'Aperture f-number', 'number', 4, 0.5, 128], ['focus', 'Focus distance from lens in metres', 'number', 3, 0.02, 100000], ['blur', 'Circle of confusion in mm', 'number', 0.03, 0.001, 0.2]],
    steps: ['Check the lens, aperture and focus distance. Choose a circle of confusion for the intended viewing conditions.', 'Divide focal length squared by the product of aperture and blur diameter. Add one focal length to find the hyperfocal distance.', 'Compare the estimated near and far limits with your subjects and review a test frame at the intended size.'],
    limit: 'Uses a thin lens and a chosen blur threshold. Real lenses, diffraction and close-up magnification can alter perceived sharpness.',
    example: ['Hyperfocal distance in metres', '20.8833'],
    run({ lens, aperture, focus, blur }) {
      const s = focus * 1000;
      if (s <= lens) throw Error('Focus distance must exceed the focal length. Check metres and millimetres.');
      const h = lens ** 2 / (aperture * blur);
      const ratio = (s - lens) / h;
      const near = focus / (1 + ratio), far = ratio >= 1 - 1e-12 ? null : focus / (1 - ratio);
      return { 'Near limit in metres': round(near, 5), 'Far limit in metres': far === null ? 'Infinity' : round(far, 5), 'Hyperfocal distance in metres': round((h + lens) / 1000, 4), 'Depth of field in metres': far === null ? 'Extends to infinity' : round(far - near, 8) };
    }
  },
  {
    id: 'photo-raw-jpeg-pairs', title: 'RAW and JPEG pair check',
    summary: 'Compare a camera folder’s filenames and list unmatched RAW files, missing originals and ambiguous pairs.',
    prompt: 'My folder contains D71_001.NEF, D71_001.JPG, D71_002.NEF and D71_003.JPG. I need to know which photographs are missing a partner.',
    fields: [['names', 'One RAW or JPEG filename per line', 'textarea', 'D71_001.NEF\nD71_001.JPG\nD71_002.NEF\nD71_003.JPG']],
    steps: ['Copy the filenames from a single camera folder. Leave out sidecars and subfolder paths.', 'Match the name before the extension without regard to case. Flag any name with several RAW or JPEG candidates.', 'Review missing partners against the original card and backups before making any file changes.'],
    limit: 'Filename matches cannot prove identical content. The list checks common camera RAW extensions and JPEGs without opening or changing any files.',
    example: ['Complete pairs', '1'],
    run({ names }) {
      const groups = new Map(), rawOnly = [], jpgOnly = [], ambiguous = [];
      let pairs = 0;
      for (const name of lines(names, 1500)) {
        const match = name.match(/^([^/\\]+)\.(jpe?g|arw|cr[23w]|dng|nef|nrw|orf|pef|raf|raw|rw2|srw|3fr|fff|iiq|rwl|x3f)$/i);
        if (!match || name.length > 255 || !match[1].trim()) throw Error(`Check “${name.slice(0, 50)}”. Enter a plain RAW or JPEG filename such as A001.NEF or A001.JPG.`);
        const key = match[1].toLowerCase();
        if (!groups.has(key)) groups.set(key, { raw: [], jpg: [] });
        groups.get(key)[/^j/i.test(match[2]) ? 'jpg' : 'raw'].push(name);
      }
      for (const { raw, jpg } of groups.values()) {
        if (raw.length > 1 || jpg.length > 1) ambiguous.push([...raw, ...jpg].join(' / '));
        else if (!jpg.length) rawOnly.push(raw[0]);
        else if (!raw.length) jpgOnly.push(jpg[0]);
        else pairs++;
      }
      return { 'Complete pairs': pairs, 'RAW without JPEG': rawOnly.join('\n') || 'None', 'JPEG without RAW': jpgOnly.join('\n') || 'None', 'Ambiguous or repeated names': ambiguous.join('\n') || 'None' };
    }
  },
  {
    id: 'photo-camera-clock', title: 'Camera clock correction',
    summary: 'Match two cameras using a shared reference shot and preview the corrected capture time on another image, even across midnight.',
    prompt: 'My camera showed 23:58:40 on 14 June 2026 when the reference clock showed 00:01:10 on 15 June. What should a shot marked 23:59:35 on 14 June show?',
    fields: [['cameraDay', 'Camera date at reference shot', 'date', '2026-06-14'], ['cameraTime', 'Camera time in HH:MM:SS', 'text', '23:58:40'], ['trueDay', 'Correct date at reference shot', 'date', '2026-06-15'], ['trueTime', 'Correct time in HH:MM:SS', 'text', '00:01:10'], ['otherDay', 'Another photo’s camera date', 'date', '2026-06-14'], ['otherTime', 'Another photo’s camera time in HH:MM:SS', 'text', '23:59:35']],
    steps: ['Use a single event visible on both cameras. Enter its camera clock and correct local date and time.', 'Subtract the camera reading from the correct reading. Apply the same signed offset to another capture.', 'Compare the preview with a known shot before adjusting capture metadata for one camera at a time.'],
    limit: 'Assumes one constant offset. Check for clock drift, time changes or a camera reset within the shoot. No metadata is edited.',
    example: ['Corrected photo time', '2026-06-15 00:02:05'],
    run({ cameraDay, cameraTime, trueDay, trueTime, otherDay, otherTime }) {
      const offset = asSeconds(trueDay, trueTime) - asSeconds(cameraDay, cameraTime);
      const updated = new Date((asSeconds(otherDay, otherTime) + offset) * 1000);
      return { 'Clock correction': offset === 0 ? 'No change' : (offset > 0 ? 'Add ' : 'Subtract ') + duration(Math.abs(offset)), 'Signed offset in seconds': offset, 'Corrected photo time': updated.toISOString().slice(0, 19).replace('T', ' ') };
    }
  },
  {
    id: 'photo-hdr-bracket', title: 'HDR shutter bracket list',
    summary: 'Plan shutter times for a set of darker and lighter exposures while keeping aperture and ISO fixed.',
    prompt: 'I metered an interior at 1/60 second. I need a five-frame bracket with one stop between shots, going from darkest to brightest.',
    fields: [['base', 'Metered shutter time in seconds', 'text', '1/60'], ['count', 'Number of exposures', 'select', '5', ['3', '5', '7', '9']], ['step', 'Stops between exposures', 'select', '1', ['1/3', '1/2', '2/3', '1', '1.5', '2', '3']]],
    steps: ['Meter the middle exposure and choose an odd number of frames with equal stop spacing.', 'For each offset, multiply the centre time by two raised to that offset in stops.', 'Set the nearest supported camera speeds and check detail in the highlights and shadows.'],
    limit: 'Shutter times are mathematical targets. Check camera limits and allow for file writing or subject movement between shots.',
    example: ['Darkest frame', '1/240 s'],
    run({ base, count, step }) {
      const [a, b = '1'] = step.split('/'), spacing = Number(a) / Number(b);
      const centre = shutter(base), mid = (Number(count) - 1) / 2;
      let total = 0;
      const plan = [];
      for (let i = -mid; i <= mid; i++) {
        const ev = i * spacing, seconds = centre * 2 ** ev;
        total += seconds;
        plan.push((ev > 0 ? '+' : '') + round(ev) + (Math.abs(ev) === 1 ? ' stop' : ' stops') + '  ·  ' + speed(seconds));
      }
      return { 'Exposure sequence': plan.join('\n'), 'Darkest frame': speed(centre / 2 ** (mid * spacing)), 'Brightest frame': speed(centre * 2 ** (mid * spacing)), 'Total shutter time in seconds': round(total, 8) };
    }
  },
  {
    id: 'photo-proof-selections', title: 'Client proof number list',
    summary: 'Turn a client’s shorthand selection into exact filenames and a list of numbers to copy into your photo catalogue.',
    prompt: 'My client selected 7, 10–12 and 11 again from 80 proofs. My files use the prefix Harbour-, four digits and .jpg. I need a clean list.',
    fields: [['chosen', 'Proof numbers or ranges, separated by commas or lines', 'textarea', '7, 10–12, 11'], ['prefix', 'Filename prefix before the digits', 'text', 'Harbour-'], ['digits', 'Minimum digits in each number', 'int', 4, 1, 9], ['extension', 'Filename extension without the dot', 'text', 'jpg'], ['last', 'Highest proof number', 'int', 80, 1, 999999999]],
    steps: ['Use a proof set numbered from one. Enter the common filename prefix, digit width, extension and last proof number.', 'Expand each inclusive range, remove repeats and keep the order of the first request for each image.', 'Check the filenames against the proof gallery before marking the selected originals for retouching.'],
    limit: 'Assumes a consecutive numbering scheme with a common prefix. It cannot verify which files actually exist in the catalogue.',
    example: ['Unique selections', '4'],
    run({ chosen, prefix, digits, extension, last }) {
      if (prefix.length > 80 || /[/\\:*?"<>|]/.test(prefix) || !/^[a-zA-Z0-9]{1,10}$/.test(extension)) throw Error('Use a plain prefix up to 80 characters and a short extension without a dot.');
      const selected = new Set(), duplicates = new Set();
      let requested = 0;
      for (const line of lines(chosen, 500)) {
        for (const item of line.split(',')) {
          const m = item.trim().match(/^(\d{1,9})(?:\s*[-–]\s*(\d{1,9}))?$/);
          if (!m) throw Error('Use comma-separated numbers or inclusive ranges such as 2, 5-8, 12.');
          const a = Number(m[1]), b = Number(m[2] || m[1]);
          if (a < 1 || b < a || b > last) throw Error(`Use ascending ranges from 1 to ${last}.`);
          requested += b - a + 1;
          if (requested > 1000) throw Error('Enter at most 1000 proof numbers including ranges and repeats.');
          for (let n = a; n <= b; n++) {
            if (selected.has(n)) duplicates.add(n);
            selected.add(n);
          }
        }
      }
      const numbers = [...selected].map(n => String(n).padStart(digits, '0'));
      return { 'Unique selections': numbers.length, 'Filenames': numbers.map(n => prefix + n + '.' + extension).join('\n'), 'Padded proof numbers': numbers.join(', '), 'Repeated selections': [...duplicates].join(', ') || 'None' };
    }
  },
  {
    id: 'photo-panorama-sweep', title: 'Panorama rotation planner',
    summary: 'Choose evenly spaced camera positions for a panorama, allowing overlap between frames and across a full circle.',
    prompt: 'I want to cover a 180 degree view with a 60 degree horizontal field of view. How many photos do I need for at least 30% angular overlap?',
    fields: [['sweep', 'Total view to cover in degrees', 'number', 180, 1, 360], ['angle', 'Horizontal view per photo in degrees', 'number', 60, 1, 179], ['overlap', 'Minimum angular overlap in per cent', 'number', 30, 0, 90]],
    steps: ['Check the horizontal field of view in the camera orientation you will use. Measure the intended sweep.', 'Reduce the maximum rotation by the required angular overlap. For a complete circle, allow a final join back to the first photo.', 'Start at the suggested centre and rotate by the same step for each shot. Review the overlap before leaving.'],
    limit: 'Uses angular overlap for one horizontal row. Pixel overlap depends on lens projection, and nearby subjects can cause stitching errors.',
    example: ['Photos needed', '4'],
    run({ sweep, angle, overlap }) {
      const full = sweep === 360, step = angle * (1 - overlap / 100);
      const span = full ? 360 : Math.max(0, sweep - angle);
      const gaps = Math.ceil(span / step - 1e-12);
      const count = full ? gaps : gaps + 1;
      const turn = gaps ? span / gaps : 0;
      const start = full ? 0 : Math.min(angle, sweep) / 2;
      return { 'Photos needed': count, 'Rotation per shot in degrees': round(turn, 6), 'First centre from left edge in degrees': round(start, 6), 'Last centre in degrees': round(start + (count - 1) * turn, 6), 'Angular overlap': gaps ? round(100 * (1 - turn / angle), 4) + '%' : 'One frame covers the view' };
    }
  },
  {
    id: 'photo-card-capacity', title: 'Camera card shot capacity',
    summary: 'Estimate how many RAW and JPEG pairs fit in the space left on your memory cards before a long shoot.',
    prompt: 'I have two cards with 60 GB free on each. I shoot 42 MB RAW and 8 MB JPEG pairs, keeping 10% free. How many pictures fit with sequential or mirrored recording?',
    fields: [['gb', 'Free decimal GB on each card', 'number', 60, 0.001, 100000], ['cards', 'Equal cards available', 'int', 2, 1, 100], ['raw', 'Average RAW file in MB, or 0', 'number', 42, 0, 5000], ['jpeg', 'Average JPEG file in MB, or 0', 'number', 8, 0, 5000], ['reserve', 'Free space to retain in per cent', 'number', 10, 0, 90]],
    steps: ['Use the actual free space and average file sizes from representative shots. Enter zero for any format you skip.', 'Deduct the reserve and divide each card’s usable space by the total file size per shutter release. Round down per card.', 'Compare sequential use with writing copies to two cards at once and check the camera’s remaining shot counter.'],
    limit: 'Uses decimal MB and GB, equally sized cards and full duplicate pairs for mirrored recording. Compressed file sizes vary by scene.',
    example: ['Shots using cards sequentially', '2160'],
    run({ gb, cards, raw, jpeg, reserve }) {
      const size = raw + jpeg;
      if (size < 0.001) throw Error('Enter a combined file size of at least 0.001 MB per photo.');
      const perCard = Math.floor(gb * 10 * (100 - reserve) / size + 1e-10);
      return { 'Shots using cards sequentially': perCard * cards, 'Shots using mirrored card pairs': cards < 2 ? 'Needs two cards' : perCard * Math.floor(cards / 2), 'Shots per card': perCard, 'MB per shutter release per card': round(size, 6), 'Cards left outside mirrored pairs': cards % 2 };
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
