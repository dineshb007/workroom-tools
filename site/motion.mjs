import { mkdirSync, readFileSync } from 'node:fs';
import { repo, read } from '../library/catalogue.mjs';

export function motion({root, put, page, s}) {
 const here='pixel-animation';
 mkdirSync(root+'/'+here+'/art',{recursive:true});
 const scripts=['runner','film','sound','timing'].map(name=>here+'/'+name+'.js');
 for(const file of [...scripts,here+'/timing.css']){
  put(file,read('site/motion/'+file.split('/')[1]));
 }
 for(const file of ['harbour.webp','clouds.webp','olympus.webp','olympus-tall.webp','thunder-cels.webp','wordmark.svg']){
  put(here+'/art/'+file,readFileSync('site/motion/'+file));
 }
 const beats=[
  ['1.2','The search','A courier runs along the harbour, looking for an answer.'],
  ['3.6','The wind-up','Zeus sees the courier and draws back his arm.'],
  ['4.2','The strike','A bolt crosses the sky. The bulb starts to light up.'],
  ['5.3','The idea','The courier holds up a hand. Zeus smiles.'],
  ['8.2','Olympus','The city falls away. Zeus sits on his throne.']
 ];
 page(here,'Pixel Zeus Universe — play an animation at 10 and 30 fps','See how timing changes a pixel animation. Watch a courier catch a bolt of inspiration, then step through the moment the light comes on.',
  `<article class="study">
   <div class="study-title"><div><small>Animation / Field note 06</small>
    <h1>Pixel Zeus Universe<span>.</span></h1></div>
    <p>Can you spot the first spark? Play the scene, then step through the lightning one frame at a time.</p></div>
   <div class="theatre">
    <div class="scene">
     <canvas id="scene" width="896" height="504" role="img" aria-label="A courier by the water at night. Zeus sends down a spark of inspiration." aria-describedby="action"></canvas>
     <div class="zeus-title" hidden><img src="art/wordmark.svg" alt="Pixel Zeus"><b>Universe</b></div>
     <button class="tap" type="button" id="tap" disabled>Play</button>
     <p id="film-status" role="status">Loading the harbour…</p>
    </div>
    <div class="desk">
     <div class="chapter"><small id="chapter">The strike</small><p id="action">A bolt crosses the sky. The bulb starts to light up.</p></div>
     <div class="clock"><strong id="counter">4.200</strong><span> / 9.00 s</span></div>
     <label class="sr" for="frame">Animation frame</label>
     <input type="range" id="frame" min="0" max="270" value="126" step="1" disabled>
     <div class="transport">
      <button type="button" id="play" class="play" disabled>Play scene</button>
      <button type="button" id="back" title="Previous frame" aria-label="Previous frame" disabled>‹</button>
      <button type="button" id="step" title="Next frame" aria-label="Next frame" disabled>›</button>
     </div>
     <div class="sampling">
      <div role="group" aria-label="Frames per second"><button type="button" data-fps="10" aria-pressed="false" disabled>10 fps</button><button type="button" data-fps="30" aria-pressed="true" disabled>30 fps</button></div>
      <button type="button" id="sound" aria-pressed="false" disabled>Sound off</button>
     </div>
     <p class="current" id="interval">One step takes 33.3 milliseconds.</p>
    </div>
    <div class="cuts" role="group" aria-label="Jump to a scene">${beats.map(([t,label,caption],i)=>`<button type="button" data-at="${t}" data-caption="${caption}" aria-pressed="${i===2}" disabled><small>0${i+1}</small> ${label}</button>`).join('')}</div>
   </div>
   <div class="lesson">
    <div><small>Try this / 10 seconds</small><h2>When does the bulb light up?</h2>
     <p>Pick <b>The strike</b> at 10 fps. Step back once. Now step forward once. The bulb appears in a single jump. At 30 fps you can see it grow.</p>
     <p>Both versions run for nine seconds. The difference is how often we draw a new picture. A slow device may skip some pictures during playback. The arrow buttons show each one.</p>
     <button type="button" class="outline" id="compare" disabled>Try the strike at 10 fps ↗</button>
    </div>
    <div><small>Behind the scene</small><h2>The first frame after the cue</h2>
     <p>The bulb starts growing at <b>4.115 seconds</b>. A frame can only show what has happened by the time we draw it.</p>
     <table><caption class="sr">First scheduled picture after the bulb starts growing</caption>
      <thead><tr><th scope="col">Rate</th><th scope="col">Frame time</th><th scope="col">Wait</th></tr></thead>
      <tbody><tr><th scope="row">10 fps</th><td>4.200 s</td><td>85 ms</td></tr>
       <tr><th scope="row">30 fps</th><td>4.133 s</td><td>18.3 ms</td></tr></tbody></table>
     <p>Round 4.115 × the frame rate up to the next whole number. Divide by the rate to get the time. The table shows rounded values for this scene.</p>
    </div>
   </div>
   <details class="credits"><summary>Read the story and see how we made it</summary>
    <p>A courier runs out of ideas on a rainy night. From the clouds, Zeus spots the problem. His lightning turns into a light bulb. The courier looks up. Zeus smiles, the city fades and the throne comes into view. Every idea starts with a spark.</p>
    <p>We drew the courier in pixels and wrote the rain, lightning and motion in JavaScript. The character and landscape illustrations were made with image generation for Pixel Zeus. Your browser plays our original music, <i>Last Ferry</i>, if you turn sound on.</p>
    <p>The controls sample the same scene at two rates. The bolt changes shape as it travels. The times above come from the scene clock. Your screen and browser can introduce extra delay.</p>
    <a href="${repo}/tree/main/site/motion">See the animation code on GitHub ↗</a>
   </details>
   <div class="next"><a href="../srt-precision/${s}">Try a subtitle timing experiment →</a>
    <a href="../problems/${s}?type=project#share">Work with me on an animation ↗</a></div>
  </article>`,null,{scripts,css:here+'/timing.css'});
}
