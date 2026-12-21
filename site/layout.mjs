import {tools} from './catalog.mjs';
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const shapes={
  calendar:'<rect x="4" y="7" width="32" height="29" rx="4"/><path d="M4 16H36 M12 4V10 M28 4V10 M11 23H19 M18 29H28"/>',
  subtitles:'<rect x="3" y="7" width="34" height="26" rx="4"/><path d="M9 26H14 M20 26H31 M9 20H22 M28 20H31"/>',
  barcode:'<path d="M4 8V32 M10 8V25 M15 8V32 M21 8V25 M24 8V25 M30 8V32 M36 8V32 M21 32H24"/>',
  turn:'<path d="M6 32V24Q6 18 12 18H24Q32 18 32 10V5 M25 12L32 5L39 12 M6 8V11 M32 27V32"/>',
  braces:'<path d="M14 4C3 4 16 20 4 20C16 20 3 36 14 36M26 4C37 4 24 20 36 20C24 20 37 36 26 36 M19 20H21"/>',
  bell:'<path d="M4 29H36 M3 35H37 M6 28A14 14 0 0 1 34 28 M20 13V6 M16 6H24 M13 23L16 20"/>',
  clock:'<circle cx="20" cy="20" r="16"/><path d="M20 10V21L27 25 M4 20H7 M33 20H36 M20 33V36"/>',
  crop:'<path d="M10 3V30H37 M3 10H30V37 M4 36L7 33 M17 23L36 4 M26 4H36V14"/>',
  links:'<path d="M17 12L22 7C31 -2 42 10 33 19L27 25 M23 28L18 33C9 42 -2 30 7 21L13 15 M13 27L27 13"/>',
  edit:'<path d="M6 34L9 24L28 5Q30 3 33 6Q37 10 35 12L16 31Z M24 9L31 16 M9 24L16 31 M24 34H36"/>'
};
export const stamp=t=>`<span aria-hidden="true" class="stamp tone-${t.icon}"><svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="3">${shapes[t.icon]}</svg></span>`;
const lead=(n=0)=>String(n+1).padStart(2,'0');
export function directory(suffix) {
  return `<section class="hero"><div><span class="eyebrow">Creative Dinesh &nbsp; / &nbsp; Free tools</span>
  <h1>Workroom<span>.</span></h1>
  <p>Twelve small tools for the work between briefs. Check a booking, fix subtitles or clean up a CSV. Everything runs in your browser.</p></div>
  <div class="deck" aria-hidden="true">${[1,2,0].map(i=>stamp(tools[i])).join('')}</div></section>
  <section id="directory" aria-label="Tool directory"><div class="bar"><label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15L21 21"/></svg><input type="search" id="search" placeholder="Search the tools" aria-label="Search the tools"></label>
  <div class="filters">${['',...new Set(tools.map(t=>t.group))].map(g=>`<button data-filter="${esc(g)}" aria-pressed="${!g}">${esc(g||'All')}</button>`).join('')}</div><span id="count" role="status">12 tools</span></div>
  <div class="cards">${tools.map((t,i)=>`<a class="tool" data-group="${esc(t.group)}" href="${t.id}/${suffix}">
    ${stamp(t)}<div><small>${lead(i)} / ${esc(t.group)}</small><h2>${esc(t.title)}</h2>
    <p>${esc(t.summary)}</p></div><span class="arrow" aria-hidden="true">↗</span></a>`).join('')}</div>
    <p id="empty" hidden>No matching tools. <button id="reset">Clear filters</button></p></section>`;
}

function field(f) {
  if (f.fields) return `<div class="wide rows" id="${f.name}"><div class="repeat"></div><template>
    <fieldset class="entry"><legend>${f.label}</legend><div class="entry-fields">${f.fields.map(field).join('')}</div>
    <button class="remove" type="button">Remove</button></fieldset></template><button class="add" type="button">+ Add ${f.label.toLowerCase()}</button></div>`;
  const name=`name="${f.name}" ${f.optional?'':'required'}`;
  const hint=`placeholder="${esc(f.placeholder)}"`;
  let control;
  if (f.type==='textarea') control=`<textarea id="${f.name}" ${name} ${hint} spellcheck="false" rows="5"></textarea>`;
  else if (f.type==='select') control=`<select ${name}>${f.options.map(o=>`<option>${esc(o)}</option>`).join('')}</select>`;
  else control=`<input type="${f.type==='zone'?'text':f.type}" ${name} ${hint} ${f.type==='zone'?'list="zones"':''} ${f.type==='number'?'step="any" min="0"':'maxlength="4096"'}>`;
  return `<div class="field${f.wide?' wide':''}"><label>${esc(f.label)}${control}</label>
    ${f.accept?`<label class="file">Choose ${f.accept.replaceAll(',',', ')}<input type="file" aria-label="Choose file for ${esc(f.label)}" data-for="${f.name}" accept="${f.accept}"></label>`:''}</div>`;
}

function subtitleControls(){
 return `<div class="wide cue-check"><button type="button" class="outline" id="check-overlaps">Check overlaps</button><span>Check the original file without moving any cues.</span></div>
 <fieldset class="wide cue-mode">
   <legend>What should move?</legend>
   <label><input type="radio" name="cue-mode" value="all" checked> Whole file</label>
   <label><input type="radio" name="cue-mode" value="range"> Selected cues</label>
 </fieldset>
 <fieldset class="wide cue-range" id="cue-range" hidden disabled>
   <legend class="cue-reader">Shift a section</legend>
   <p id="count-cues">Count caption blocks from 1 in file order. Or highlight dialogue in the text above.</p>
   <button type="button" id="mark-cues">Use highlighted text</button>
   <div class="entry-fields">
    <div class="field"><label>First cue<input name="cue-first" type="number" min="1" required placeholder="3" aria-describedby="count-cues"></label></div>
    <div class="field"><label>Last cue (optional)<input name="cue-last" type="number" min="1" placeholder="To the end" aria-describedby="count-cues"></label></div>
    <div class="field"><label>Move captions<select name="cue-direction"><option value="later">Later</option><option value="earlier">Earlier</option></select></label></div>
    <div class="field"><label>Seconds<input name="cue-seconds" type="text" inputmode="decimal" maxlength="12" required placeholder="2 or 0.750"></label></div>
   </div>
   <p id="cue-preview" role="status" dir="auto"></p>
 </fieldset>`;
}

export function toolPage(t,i,links,suffix) {
  const related=tools.filter(x=>x.group===t.group&&x.id!==t.id)[0];
  return `<section class="intro">${stamp(t)}<div><span class="eyebrow">${esc(t.group)} &nbsp;/&nbsp; Tool ${lead(i)}</span><h1>${esc(t.title)}<span>.</span></h1><p>${esc(t.summary)}</p></div></section>
  <div class="workbench">
  <form id="inputs" data-tool="${t.id}" autocomplete="off" spellcheck="false">
  <div class="formtop"><h2>Inputs</h2><div><button type="button" data-example>Use sample</button><button type="button" id="clear">Clear</button></div></div>
  ${t.id==='shift-handover'?'<p class="help">Leave out guest details. Use one date per sheet.</p>':''}
  <div class="fields">${t.fields.map(f=>field(f)+(t.id==='subtitle-sync' && f.name==='srt'?subtitleControls():'')).join('')}</div>
  ${t.id==='meeting-overlap'?'<datalist id="zones"></datalist>':''}
  <div class="submit"><button class="solid">${esc(t.action)} →</button><small>${t.fields.some(f=>f.accept)?'UTF-8 · 2 MiB per file':'Local processing'}</small></div>
  <p id="status" role="status" tabindex="-1"></p></form>
  <section class="out" aria-label="Result">
  <div id="before"><span class="eyebrow">Try it first</span><h2>${esc(t.example)}</h2><button data-example class="outline">Run example →</button>
  ${t.id==='subtitle-sync'?'<div class="stay-examples"><button type="button" class="outline" id="try-section">Try moving cues 3–4</button><button type="button" class="outline" id="try-overlaps">Try a 3 ms overlap</button></div>':''}
  ${t.id==='booking-overlap'?'<div class="stay-examples"><button type="button" class="outline" id="try-moved">Try a moved booking</button><button type="button" class="outline" id="try-cancelled">Try a cancellation</button></div>':''}
  <p>No uploads or accounts. Refreshing this page clears the workspace.</p></div>
  <div id="after" hidden><span class="eyebrow">Result</span><h2 id="headline" tabindex="-1"></h2><p id="note"></p>
  <div id="table" tabindex="0" role="region" aria-label="Result table"></div>
  <textarea id="result" rows="9" readonly aria-label="Output text" spellcheck="false"></textarea><pre id="sheet"></pre>
  <div id="actions"></div><p id="feedback" role="status"></p></div></section></div>
  <section class="notes"><div><h2>How to use it</h2><p>${esc(t.how)}</p></div>
  <div><h2>What to check</h2><p>${esc(t.limit)}</p></div></section>
  <div class="resources"><span>Further reading</span> ${t.id==='booking-overlap'||t.id==='json-extract'?'<a href="../field-report.pdf">Field report (PDF) ↗</a>':''} ${links.map((url,n)=>`<a rel="noreferrer" href="${esc(url)}">${url.includes('shopify.com')?'Shopify Community':url.includes('github.com')?'GitHub issue #'+url.split('/').pop():'r/'+url.split('/')[4]}${url.includes('github.com')?'':' '+(n+1)} ↗</a>`).join(' ')}
  ${t.ref?`<a href="${esc(t.ref[1])}" rel="noreferrer">${esc(t.ref[0])} ↗</a>`:''}
  ${t.id==='json-extract'?`<a href="../json-study/${suffix}">Read the test report →</a>`:''}</div>
  <div class="next"><a href="../${related.id}/${suffix}">Also try ${esc(related.title)} →</a>
  <a href="https://creativedinesh.com/#contact">Need ${esc(t.service)}? Talk to Dinesh ↗</a></div>`;
}
