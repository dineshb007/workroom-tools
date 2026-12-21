import {repo,read} from '../library/catalogue.mjs';

export function precision({page,put,s}){
 const rev='c88144644c3d9f3aaa2a396f7fe5d5f832c6bf44';
 const base='https://github.com/TypesettingTools/Aegisub/blob/'+rev+'/';
 put('precision.css',read('site/precision.css'));
 put('precision.js',read('site/precision.js'));
 put('aegisub-448.patch.txt',read('docs/aegisub-448.patch.txt'));
 page('srt-precision','Why two snapped subtitles can overlap by 1 ms','Try a subtitle boundary, switch off rounding and inspect a proposed change to Aegisub with its 200-case test.',
  `<article class="report precision">
  <small>Video / Field note 05 · 21 December 2026</small>
  <h1>One millisecond too soon<span>.</span></h1>
  <p>By <a href="https://creativedinesh.com/">Dinesh Babariya</a> · Creative Dinesh</p>
  <p>Two captions look joined in the editor. Open the SRT file and the first ends at 2.651 seconds. The second starts at 2.650. The two cues overlap by one millisecond.</p>
  <section class="join" aria-label="Try a subtitle boundary">
   <small>Move the end of the first cue</small>
   <div class="seconds"><label for="boundary">End time</label><strong id="end-time">2,651 ms</strong></div>
   <input id="boundary" type="range" min="2650" max="2660" step="1" value="2651" aria-describedby="hint">
   <div class="ticks"><span>2,650 ms</span><span>2,660 ms</span></div>
   <svg viewBox="0 0 480 100" aria-hidden="true">
    <rect x="0" y="7" width="480" height="36" rx="6" fill="#f7f6fc"/>
    <rect x="0" y="57" width="480" height="36" rx="6" fill="#f7f6fc"/>
    <rect id="early-cue" x="0" y="7" width="112" height="36" rx="6" fill="#151513"/>
    <rect id="late-cue" x="80" y="57" width="400" height="36" rx="6" fill="#151513"/>
    <rect id="difference" x="80" y="0" width="32" height="100" fill="#ff5728"/>
   </svg>
   <div class="seconds"><label for="exact">Next cue starts</label><strong id="join-time">2,650 ms</strong></div>
   <output id="join-result" for="boundary exact">1 ms overlap</output>
   <label class="exact"><input id="exact" type="checkbox">Keep the exact milliseconds</label>
   <p id="hint">The top bar shows the first cue. The bottom bar starts at the marker. Orange shows an overlap. A dotted box shows a gap. Move to 2,655 ms to try it.</p>
  </section>
  <h2>What changes the time?</h2>
  <p>In <a href="https://github.com/TypesettingTools/Aegisub/issues/448">Aegisub issue 448</a>, an editor reported tiny overlaps after snapping captions together. I could reproduce the one-millisecond difference in the example from the discussion.</p>
  <p>One part of the editor stores the full time. When the <a href="${base}src/audio_timing_dialogue.cpp#L259-L266">audio markers load</a>, a <a href="${base}libaegisub/include/libaegisub/ass/time.h#L31-L33">conversion to an integer</a> rounds the time to the nearest 10 ms. The next line can snap to that rounded marker while the previous line keeps its original end. The <a href="${base}libaegisub/ass/time.cpp#L62-L91">SRT writer</a> saves both values down to the millisecond.</p>
  <h2>One small change</h2>
  <p>I added a way to read the stored milliseconds directly and used it for the start and end markers. That leaves the normal rounding rule for ASS subtitles alone. The example above illustrates this change in your browser.</p>
  <h2>What I tested</h2>
  <p>I used each time from 2,600 to 2,699 ms once in each direction. I moved the next start to the previous end, then tried moving the previous end to the next start. Each time the moving edge began 37 ms away, within a 100 ms snap range.</p>
  <div class="tablebox" tabindex="0" role="region" aria-label="Results for 200 joins per version"><table>
   <thead><tr><th scope="col">SRT result</th><th scope="col">Original</th><th scope="col">Proposed</th></tr></thead>
   <tbody><tr><th scope="row">Joined</th><td>20</td><td>200</td></tr><tr><th scope="row">Overlap</th><td>90</td><td>0</td></tr><tr><th scope="row">Gap</th><td>90</td><td>0</td></tr></tbody>
  </table></div>
  <p>The ASS boundary matched in all 200 cases for each version. I used the time, marker loading and <a href="${base}src/audio_timing_dialogue.cpp#L830-L923">snapping code</a> with simple stand-ins for the marker objects and no video or keyframes. This checks a specific case in isolation. It does not measure how often this happens in real projects.</p>
  <p class="callout">This is a proposed change. I have not tested the full editor or its own test suite. The next check is to drag both edges in a real project, save SRT and ASS files, then reopen both.</p>
  <h2>Try it on your own file</h2>
  <p>Open the subtitle tool, load your SRT and choose <strong>Check overlaps</strong>. You can save the timestamps without the dialogue. Two people may be speaking at once, so listen before trimming.</p>
  <div class="actions"><a class="solid" href="../subtitle-sync/${s}?example=overlap">Try the 3 ms example →</a>
    <a href="../aegisub-448.patch.txt" download="aegisub-448.patch" class="outline">Proposed patch ↓</a></div>
  <details><summary>Repeat the C++ check</summary>
   <p>Use the <a href="${repo}">Workroom source</a>, Git, Python 3.10 or newer and a C++17 compiler. From the Workroom folder, point the <a href="${repo}/blob/main/tests/aegisub.py">test</a> at a clean copy of <a href="https://github.com/TypesettingTools/Aegisub/tree/${rev}">Aegisub ${rev.slice(0,8)}</a>.</p>
   <pre>python3 tests/aegisub.py /path/to/Aegisub</pre>
   <p>The test checks the source files, makes temporary copies, runs the original case, applies the included patch to those copies and runs the same cases again. It leaves your source folder alone.</p>
  </details>
  <p><a href="../research/${s}">Back to the research notes →</a></p>
  </article>`,null,{scripts:['precision.js'],css:'precision.css'});
}
