import {read,repo} from '../library/catalogue.mjs';
import {esc} from './layout.mjs';

export function teams({put,page,s}){
 const samples=['team-smollm2','team-qwen'].map(name=>{
  const data=read('docs/'+name+'.json');
  put(name+'.json',data);return JSON.parse(data);
 });
 put('team-order.css',read('site/team.css'));
 put('team-order.js',"'use strict';\n(()=>{const samples="+JSON.stringify(samples)+";\n"+read('site/team.js')+"\n})();");
 page('team-order','Two votes for the wrong team — a local AI test','I tried two local models on fictional hotel requests. See which answers changed, which stayed wrong and how to repeat the check.',
 `<article class="report orders">
  <small>Local AI / Field note 07 · 21 December 2026</small>
  <h1>Two votes for the wrong team<span>.</span></h1>
  <p>By <a href="https://creativedinesh.com/">Dinesh Babariya</a> · Creative Dinesh</p>
  <p>In this fictional example a guest wants to confirm a check-in date. I gave a small AI model a list of hotel teams. It chose Maintenance. I reversed the list and tried again. Same answer.</p>
  <section class="votes" aria-label="Compare the recorded hotel requests">
   <div class="controls">
    <label>Model<select id="order-model"><option value="0">SmolLM2 135M</option><option value="1">Qwen2.5 0.5B</option></select></label>
    <label>Team list<select id="wording"><option value="explained">With descriptions</option><option value="plain">Names only</option></select></label>
   </div>
   <div class="picker">
    <button type="button" id="earlier" aria-label="Previous request">←</button>
    <label><span class="sr">Request</span><select id="request-no">${samples[0].compare.map((r,i)=>`<option value="${i}" ${i===17?'selected':''}>Request ${i+1} of 20</option>`).join('')}</select></label>
    <button type="button" id="later" aria-label="Next request">→</button>
   </div>
   <div aria-live="polite" aria-atomic="true">
    <blockquote id="question">“Can you confirm the check-in date on my reservation?”</blockquote>
    <div class="pair">
     <div><small>First order</small><strong id="one">Maintenance</strong></div>
     <div><small>Reversed</small><strong id="two">Maintenance</strong></div>
    </div>
    <p id="verdict">Both answers agree. The expected choice was Bookings.</p>
   </div>
   <details><summary>See the two lists</summary><p>Only the order of the teams in the question changes here. The allowed answers in the JSON format stay in their original order.</p>
    <ol id="team-list"></ol><ol id="team-reversed"></ol>
   </details>
   <div class="tally" id="votes-summary"></div>
  </section>
  <h2>Which change mattered?</h2>
  <p><small>Recorded results · Two local models</small></p>
  <p>In <a href="../local-lab/${s}">the first test</a> I changed two things at once. I reversed the team names in the question and the list of answers the program allows. This time I changed them separately using the same 12 requests.</p>
  <p><strong>Answers that changed out of 12</strong></p>
  <div class="tablebox" tabindex="0" role="region" aria-label="Responses that changed compared with the original order">
   <table><thead><tr><th scope="col">What I reversed</th><th scope="col">SmolLM2</th><th scope="col">Qwen2.5</th></tr></thead><tbody>
   <tr><th scope="row">Names in the question</th><td>9</td><td>12</td></tr>
   <tr><th scope="row">Allowed answers only</th><td>0</td><td>0</td></tr>
   <tr><th scope="row">Both lists</th><td>9</td><td>12</td></tr></tbody></table>
  </div>
  <p>The question’s wording mattered in these runs. I also tried 20 new requests with the allowed answers fixed. I tested plain team names and a longer prompt that explained each team’s job. Those are the requests you can step through above.</p>
  <h2>Would a second vote help?</h2>
  <p>I tried one rule. Pass a request on only if both answers name the same working team. Send disagreements, unclear answers and requests marked Review to the front desk.</p>
  <div class="tablebox" tabindex="0" role="region" aria-label="Requests passed to a working team out of 20 new examples">
   <table><thead><tr><th scope="col">Model and list</th><th scope="col">Passed</th><th scope="col">Sent to wrong team</th></tr></thead>
    <tbody><tr><th scope="row">SmolLM2 · names</th><td>1 of 20</td><td>0</td></tr>
    <tr><th scope="row">SmolLM2 · descriptions</th><td>1 of 20</td><td>1</td></tr>
    <tr><th scope="row">Qwen · names</th><td>0 of 20</td><td>0</td></tr>
    <tr><th scope="row">Qwen · descriptions</th><td>0 of 20</td><td>0</td></tr></tbody></table>
  </div>
  <p>That rule passed very little work on. It even passed one request to the wrong team. For these messages, I’d give guests a simple choice and let staff handle the rest.</p>
  <fieldset class="guest"><legend>Try the guest form</legend>
   <p>What do you need help with? Choose all that apply.</p>
   <label><input type="checkbox" value="Bookings"> A booking or a change of dates</label>
   <label><input type="checkbox" value="Housekeeping"> Cleaning, towels or supplies</label>
   <label><input type="checkbox" value="Maintenance"> Something needs fixing</label>
   <label><input type="checkbox" value="Review"> Something else or I’m unsure</label>
   <output id="destination">Choose a request above.</output>
   <p class="hint">A demonstration only. Nothing is sent to a hotel.</p>
  </fieldset>
  <h2>Test your own model</h2>
  <p>The download includes both recorded runs. You can also run the check with an installed local text model that supports structured output in Ollama. Use Python 3.10 or later from the extracted folder.</p>
  <div class="actions"><a href="../downloads/local-lab.zip" class="solid" download>Get Local Lab ↓</a><a href="../local-lab/${s}#run">Set up Ollama →</a></div>
  <pre>ollama list
python3 study.py --run --model MODEL_TAG --save my-study.json</pre>
  <p>Replace <code>MODEL_TAG</code> with the full local name. On Windows, use <code>py</code> in place of <code>python3</code>. This makes 256 local requests per model. It uses invented messages and downloads no models.</p>
  <div class="upload"><label for="own-run"><b>Read a study file</b></label><input id="own-run" type="file" accept=".json,application/json">
   <div id="read-status" role="status">Open a study.py report up to 128 KB. It stays in your browser.</div>
   <div id="own-results" hidden><p id="own-compare"></p><a href="#order-model">Explore the 20 new requests above ↑</a></div>
  </div>
  <details><summary>Method, limits and original files</summary>
   <p>Each model saw 12 messages with four combinations of prompt and allowed answer order. It then saw 20 different messages with two prompt styles and two orders. I repeated each set in reverse sequence. That is (12 × 4 + 20 × 4) × 2 = 256 answers per model. All 512 answers used an allowed label. Every repeated answer matched.</p>
   <p>I wrote the examples and chose the expected teams before each test. The second set had five examples per team, counting Review as a fourth choice. It includes mixed requests. The longer prompt also clarifies what goes to Review. The two prompt styles therefore differ in more than length alone.</p>
   <p>I used <a href="https://ollama.com/library/smollm2:135m-instruct-q4_K_M">SmolLM2 135M</a> and <a href="https://ollama.com/library/qwen2.5:0.5b-instruct-q4_K_M">Qwen2.5 0.5B</a> with Q4_K_M weights in Ollama ${esc(samples[0].ollama)}. Both used temperature 0, seed 7, a 2,048-token context and a 48-token output limit. A different version, machine or model could give different results. No hotel or real guest took part.</p>
   <p><a href="../team-smollm2.json" download>SmolLM2 answers ↓</a> · <a href="../team-qwen.json" download>Qwen answers ↓</a> · <a href="${repo}/blob/main/skills/check-local-ai/scripts/study.py">Test code ↗</a></p>
   <p>Related reading on <a href="https://arxiv.org/abs/2309.03882">answer position</a> and <a href="https://arxiv.org/abs/2406.19470">changes in accuracy</a>. These papers study other tasks.</p>
  </details>
  <p><a href="${repo}/issues/1">Compare results on GitHub ↗</a> · <a href="../problems/${s}?type=project#share">Discuss a guest request form ↗</a></p>
 </article>`,null,{scripts:['team-order.js'],css:'team-order.css'});
}
