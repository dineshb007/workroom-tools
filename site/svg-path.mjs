import {repo,read} from '../library/catalogue.mjs';

export function sail({page,put,s}){
 const sample='M50 42V10L10 42 m46 0 0-24 24 24 M5 47H85L76 55H13Z';
 put('svg-path.js',"'use strict';\n(()=>{\n"+read('lib/svg-path.mjs').replace(/^export /gm,'')+'\n'+read('site/svg-view.js')+'\n})();');
 put('svg-path.css',read('site/svg-path.css'));
 page('svg-path','How to close an SVG path without moving the next shape',
  'See why adding Z before a relative move shifts a sail. Check one SVG path, compare the outlines and copy the corrected data in your browser.',
  `<article class="sail">
   <div class="sail-head"><div><small>Design / Field note 08</small><h1>The sail that moved<span>.</span></h1></div>
   <p>My drawing looked fine. I closed two SVG outlines and the little sail jumped off the boat. Try all three versions.</p></div>
   <section class="sail-stage" aria-label="Compare SVG paths" id="compare">
    <div class="sail-paper">
     <div class="sail-ruler"><span id="picture-label">01 / Two sails</span><span id="view-label">Drawing units</span></div>
     <svg id="sailboat" viewBox="-5 -10 136 79" role="img" aria-labelledby="sail-title sail-desc">
      <title id="sail-title">A sailboat drawn with one SVG path</title>
      <desc id="sail-desc">The smaller sail is 40 units too far to the right.</desc>
      <defs>
       <pattern id="blueprint" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5V0H5" stroke="#506b73" stroke-opacity=".2" stroke-width=".15" fill="none"/></pattern>
       <linearGradient id="paint" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="64"><stop offset="0" stop-color="#ff642c"/><stop offset=".695" stop-color="#ff642c"/><stop offset=".696" stop-color="#112d39"/></linearGradient>
      </defs>
      <g id="harbour">
       <rect x="-6" y="-11" width="140" height="82" fill="url(#blueprint)"/>
       <circle cx="22" cy="15" r="10" fill="#ffc935"/>
       <path d="M-5 55H131V70H-5Z" fill="#88ccdb"/>
       <path d="M-5 55H131 M2 60H29 M34 60H73 M60 65H93 M110 60H129 M4 65H15 M82 57H98" fill="none" stroke="#174553" stroke-width=".36"/>
       <path d="M73 2q3 0 4 2q1-2 4-2 M84 -2q2 0 3 1.6q1-1.6 3-1.6" fill="none" stroke="#112d39" stroke-width=".52" stroke-linecap="round"/>
       <path d="M50 45V3L37 6L50 9" fill="#112d39" stroke="#112d39" stroke-width=".63"/>
       <g id="drift-guide">
        <path d="M56 42V18L80 42Z" fill="#fff" fill-opacity=".42" stroke="#263c47" stroke-width=".46" stroke-dasharray="1.3 1.2"/>
        <path d="M56 15V10M96 15V10M56 12H96M59 10.5L56 12L59 13.5M93 10.5L96 12L93 13.5" fill="none" stroke="#112d39" stroke-width=".47"/>
        <text x="76" y="9" font-size="4.3" font-family="monospace" text-anchor="middle" font-weight="bold" fill="#112d39">+40 units</text>
       </g>
      </g>
      <path id="original-shadow" d="" fill="#234d5d" fill-opacity=".14" stroke="#294e5c" stroke-width="1.5" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>
      <path id="artwork" d="M50 42V10L10 42Z m46 0 0-24 24 24Z M5 47H85L76 55H13Z" fill="url(#paint)" stroke="#112d39" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      <path id="seams" fill="none" stroke="#112d39" stroke-width="2" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>
      <g id="ports" fill="#fff1cb"><circle cx="21" cy="51" r="1.4"/><circle cx="28" cy="51" r="1.4"/><circle cx="35" cy="51" r="1.4"/></g>
     </svg>
     <div class="sail-ruler"><span id="sail-key">Dotted line = original sail</span><span id="art-count">3 shapes</span></div>
    </div>
    <div class="sail-notes">
     <small>Compare the outlines</small>
     <div role="group" aria-label="Path version" class="sail-switch">
      <button data-view="original" aria-pressed="false">Original</button>
      <button data-view="blind" aria-pressed="true">Just add Z</button>
      <button data-view="fixed" aria-pressed="false">Keep position</button>
     </div>
     <div id="explain" role="status"><h2 id="sail-state">40 units to the right</h2>
      <p id="sail-why">The little sail starts at (96, 42). Closing the first sail changed where the next move began.</p></div>
     <label class="sail-rule" hidden>Fill rule <select id="rule"><option value="nonzero">Nonzero</option><option value="evenodd">Even–odd</option></select></label>
     <a href="#try-path" class="outline">Check your own path ↓</a>
    </div>
   </section>
   <section id="try-path" aria-labelledby="check-heading">
    <div><h2 id="check-heading">Try one path.</h2>
     <p>Copy the <code>d</code> value from a single SVG path. Leave out the quotes and tags. The check runs in this tab.</p>
     <label for="path-in">Path data</label>
     <textarea id="path-in" spellcheck="false" autocapitalize="off" autocomplete="off" aria-describedby="path-limit path-error">${sample}</textarea>
     <p id="path-limit">Up to 64,000 characters and 2,000 command groups, including the new closes. Keep coordinates within ±1,000,000 and use up to nine decimal places.</p>
     <div class="actions"><button class="solid" id="path-go">Check path</button><button id="restore-boat" class="outline">Reset boat</button></div>
     <p id="path-error" role="alert"></p>
    </div>
    <div id="path-result"><small>Path check</small>
     <h2 id="path-count" role="status">2 open outlines</h2>
     <p id="risk-count">One starting point moves if you just add Z.</p>
     <a href="#compare" id="inspect-drawing">Compare above ↑</a>
     <details id="breakdown"><summary>Show start and end points</summary><div class="sail-table"></div></details>
     <div id="path-export">
      <p>For filled shapes only. Closing an outline can change strokes, joins and markers. Work on a copy and check the result in your drawing app.</p>
      <label for="path-out">Closed path with positions kept</label>
      <textarea id="path-out" readonly spellcheck="false"></textarea>
      <div class="actions"><button id="copy-path" class="solid">Copy path</button><button class="outline" id="save-path">Save text ↓</button></div>
      <p id="copy-message" role="status"></p>
     </div>
    </div>
   </section>
   <div class="sail-story">
    <small>How it works / 21 December 2026</small>
    <h2>One letter changes the starting point.</h2>
    <p>The big sail starts at (50, 42) and ends at (10, 42). Your browser fills the triangle even though its bottom edge is open.</p>
    <p>The next instruction, <code>m46 0</code>, means “move 46 units right from here”. In the original, 10 + 46 = 56. Adding <code>Z</code> puts the pen back at 50, so the next move lands at 96.</p>
    <p>To keep the sail at 56, use <code>M56 42</code>. A capital M names a point on the page. The next two pairs still describe relative lines, so they need a lower-case <code>l</code>. Copying those pairs unchanged after the capital M would move them too.</p>
    <h3>What the preview can tell you</h3>
    <p>This checks one path in its own coordinates. The thin outline and guides are added here. A dotted line shows a gap or the earlier position. Your browser may smooth the edges differently after a close. Styles, transforms, holes in a solid and self-intersections need a separate check. It cannot certify a solid or a cutting file.</p>
    <h3>Same area. Wrong width.</h3>
    <p>People reported filled shapes importing as outlines in <a href="https://github.com/openscad/openscad/issues/3430">OpenSCAD issue 3430</a>. I tried four copies of this boat, each with a 1 mm extrusion. Only the two sails and the hull went into the test.</p>
    <table class="sail-results">
     <caption>OpenSCAD import of the four drawings</caption>
     <thead><tr><th scope="col">Drawing</th><th scope="col">Top area</th><th scope="col">Width</th></tr></thead>
     <tbody>
      <tr><th scope="row">Original</th><td>712.69 mm²</td><td>80 mm</td></tr>
      <tr><th scope="row">Just add Z</th><td>1,500 mm²</td><td>115 mm</td></tr>
      <tr><th scope="row">Keep position</th><td>1,500 mm²</td><td>80 mm</td></tr>
      <tr><th scope="row">Reference</th><td>1,500 mm²</td><td>80 mm</td></tr>
     </tbody>
    </table>
    <p>Both ways of closing the sails gave the right area. Only “Keep position” put all three pieces where they belonged. Its triangles matched a separate drawing made with absolute coordinates.</p>
    <p>I used openscad-wasm 0.0.4, which reported a build date of 18 July 2025. Desktop versions and other drawings may give different results. This example works around one import problem.</p>
    <div class="actions"><a class="solid" href="../downloads/svg-path-study.zip" download>Try the four files ↓</a><a href="${repo}/tree/main/docs/svg-path">Read the test</a></div>
    <p>See the SVG rules for <a href="https://www.w3.org/TR/SVG2/painting.html#FillProperties">fill</a>, <a href="https://www.w3.org/TR/SVG2/paths.html#PathDataMovetoCommands">moves</a> and <a href="https://www.w3.org/TR/SVG2/paths.html#PathDataClosePathCommand">closing a path</a>. Check the <a href="${repo}/blob/main/lib/svg-path.mjs">source</a> and <a href="${repo}/blob/main/tests/paths.test.mjs">test cases</a>.</p>
    <p>By <a href="https://creativedinesh.com/">Dinesh Babariya</a> · <a href="../research/${s}">All field notes →</a></p>
   </div>
  </article>`,null,{scripts:['svg-path.js'],css:'svg-path.css'});
}
