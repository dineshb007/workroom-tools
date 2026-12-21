import {readFileSync} from 'node:fs';
import {read,repo} from '../library/catalogue.mjs';
import {room,variants} from '../docs/caption-order/comparison.mjs';

const shots='docs/caption-order/frames/';
const frames=JSON.parse(read(shots+'frames.json'));
const labels=['All three put B-204 on the left. I wanted to read the room number first, from the right.',
 'The start mark moved B-204 to the right in Chrome. It stayed on the left in LibVLC and libass.',
 'With a pair of marks around the line, all three put B-204 on the right and the full stop on the left.'];
const marks=['No added marks','Start with U+200F','U+2067 at the start · U+2069 at the end'];

function shot(key,alt) {
  const {width,height}=frames.find(f=>f.name===key);
  const bytes=readFileSync(shots+key+'.png').toString('base64');
  return `<img src="data:image/png;base64,${bytes}" width="${width}" height="${height}" alt="${alt}">`;
}
function clip(i,key,title,format,right) {
  const side=right?'right':'left';
  return `<figure><figcaption><span>${title}</span><small>${format}</small></figcaption>
    <div class="exposure">${shot(key+(i+1),'Arabic caption with B-204 on the '+side+' and the full stop on the '+(right?'left':'right')+'.')}</div>
    <p class="position${right?' to-right':''}">B-204 on the ${side}</p></figure>`;
}
export function captionOrder({page,put,s}) {
 const src=read('docs/caption-order/comparison.mjs').replace(/^export /gm,'');
 put('caption-order.js',"'use strict';\n(()=>{\n"+src+'\n'+read('site/caption-test.js')+'\n})();\n');
 put('caption-order.css',read('site/caption-order.css'));
 page('caption-order','Arabic subtitles with English room numbers',
 'See why B-204 changes sides in Arabic captions. Download a 12-second SRT, WebVTT or ASS comparison and test a line in your own player.',
 `<article class="cap-proof">
 <section class="cap-lead">
  <small>Film / Field note 09</small>
  <h1>Which side is <bdi>B-204</bdi> on<span>?</span></h1>
  <p>The caption says “The room has changed.” I want the room number on the right, where the Arabic sentence starts. Look at the full stop too.</p>
 </section>
 <section class="cap-reel" aria-label="Recorded caption comparison">
  <div class="cap-switch" role="group" aria-label="Select a version" hidden>
  ${variants.map(({label},i)=>`<button type="button" aria-pressed="${i===1}" data-cue="${i}"><small>00:0${4*i}</small>${label}</button>`).join('')}
  </div>
  <div aria-live="polite" aria-atomic="true">
  ${variants.map(({label},i)=>`<div class="cap-frame">
    <h2>00:0${4*i} · ${label}</h2>
    <div class="cap-pair">
     ${clip(i,'web','Chrome 159','WebVTT',i>0)}
     ${clip(i,'vlc','LibVLC 3.0.24','SRT',i===2)}
     ${clip(i,'ass','libass 0.17.5','ASS',i===2)}
    </div>
    <div class="cap-legend"><p>${labels[i]}</p><small>${marks[i]}</small></div>
  </div>`).join('')}
  </div>
 </section>
 <p class="cap-credit">Actual frames recorded on a Mac. Each file keeps the original order of the words and numbers. <a href="#findings">See the test setup</a>.</p>
 <section class="cap-download" id="test">
  <div><small>Try it / 12 seconds</small><h2>Check your player.</h2>
   <p>Choose a format and load the file as subtitles on a video at least 12 seconds long. Watch from the start. At 4 seconds the same line starts with an invisible mark. At 8 seconds a pair of marks surrounds the line.</p>
   <p>Use these files for review. Keep your original captions. Some editors remove these invisible marks or handle them differently.</p>
  </div>
  <div class="cap-card">
   <div id="cap-maker" hidden>
    <div class="cap-label"><label for="cap-input">One Arabic line</label><button type="button" id="cap-reset">Use sample</button></div>
    <textarea id="cap-input" rows="2" dir="auto" lang="ar" aria-describedby="cap-help cap-error" autocomplete="off" spellcheck="false">${room}</textarea>
    <p id="cap-help">Type plain text, up to 120 characters. Your line stays in this browser. The recorded frames above always show the sample.</p>
    <p id="cap-error" role="alert"></p>
    <div class="cap-files" role="group" aria-label="Download the three versions together">
     ${['srt','vtt','ass'].map(ext=>`<button class="solid" type="button" data-format="${ext}">Save ${ext.toUpperCase()} ↓</button>`).join('')}
    </div>
    <p id="cap-status" role="status"></p>
   </div>
   <a href="../downloads/caption-order.zip" download>Download the samples, frames and source ↓</a>
  </div>
 </section>
 <section class="cap-wrap">
  <small>Second test / ASS subtitles</small>
  <h2>One full stop moved when I pressed Return.</h2>
  <p>Here the message reads “Your room is ready. Collect your key.” I kept the same font and space for the text. Watch the dot on the first line.</p>
  <div class="cap-triptych">
  ${['Automatic wrap','Manual break','Pair on each line'].map((v,i)=>`<figure><figcaption><strong>${v}</strong></figcaption><div class="exposure">${shot('wrap'+(i+1),'Two lines of Arabic. The first full stop is on the '+(i===1?'right':'left')+'.')}</div><p>Full stop on the ${i===1?'right':'left'}</p></figure>`).join('')}
  </div>
  <p>At six widths from 280 to 480 pixels the words wrapped. A manual break moved the first full stop to the right. With a pair of marks on each line, the pictures matched the automatic wrap pixel for pixel. At 520, 560 and 600 pixels the original fitted on one line.</p>
 </section>
 <section class="cap-method" id="findings">
  <h2>What I tested</h2>
  <p>WebVTT normally looks for the first strongly directional character on each line. The B in B-204 reads left to right. A right-to-left mark (RLM) can change the starting direction. A right-to-left isolate (RLI) and its closing mark (PDI) keep a run of text together.</p>
  <p>I tested WebVTT in Chrome 159, SRT in LibVLC 3.0.24 and ASS in libass 0.17.5. All three used 1280 × 720 frames and requested Arial. The second test used libass alone. Both the player and the format changed in the first test, so it cannot tell us which caused the difference.</p>
  <p>See <a href="https://www.w3.org/TR/webvtt1/">WebVTT direction</a> and <a href="https://www.w3.org/International/questions/qa-bidi-unicode-controls">W3C’s guide to direction marks</a>. The <a href="https://github.com/libass/libass/issues/661">wrapping discussion</a> and <a href="https://github.com/libass/libass/issues/741">punctuation example</a> cover a wider problem. Your editor, fonts and export settings may give a different result.</p>
  <div class="actions"><a href="${repo}/tree/main/docs/caption-order">Repeat the test ↗</a><a href="../subtitle-sync/${s}">Fix subtitle timing →</a><a href="https://pixelzeus.com/branding-and-film/#night-desk">See our bilingual film demo ↗</a></div>
 </section></article>`,null,{scripts:['caption-order.js'],css:'caption-order.css'});
}
