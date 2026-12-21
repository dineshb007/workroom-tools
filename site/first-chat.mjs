import {read} from '../library/catalogue.mjs';

export function firstChat({page,put,s}){
 put('first-chat.css',read('site/first-chat.css'));
 put('first-chat.js',read('site/first-chat.js'));
 page('first-chat','Run your first local AI chat without code','Use LM Studio on Mac, Windows or Linux to try a local model. Then check whether it keeps the zeros in a booking reference.',
 `<article class="starter">
 <div class="first-head">
   <div><small>Workroom &nbsp; / &nbsp; Beginner guide</small>
   <h1>Your first local AI chat<span>.</span></h1>
   <p>Can a model read a booking reference without losing the first two zeros? Try it here, then run the same check on your computer.</p>
   <div class="actions"><a class="solid" href="#try">Try the example ↓</a><a href="#setup">Set up LM Studio ↓</a></div></div>
   <div class="ticket" aria-hidden="true"><div><span>Hotel &nbsp; / &nbsp; 01</span><strong>0042</strong><span>Booking reference</span></div><i></i></div>
 </div>
 <section id="try" class="test">
   <div><small>01 &nbsp; / &nbsp; No install needed</small><h2>Keep the zeros.</h2>
   <p>Here’s a fictional message. Copy it into a chat, or try the two sample replies.</p>
   <blockquote id="question">A guest in room 42 has booking reference 0042. Reply with the four characters of the booking reference only. Keep the zeros.</blockquote>
   <button type="button" class="outline" id="copy-question">Copy prompt</button><span id="copy-note" role="status"></span>
   </div>
   <form id="answer-check" autocomplete="off">
   <label for="answer">What did the model reply?</label>
   <textarea id="answer" rows="2" spellcheck="false" placeholder="Paste the sample reply here" maxlength="500"></textarea>
   <div class="examples"><span>Try</span><button type="button" data-answer="42">42</button><button type="button" data-answer="0042">0042</button></div>
   <div class="actions"><button type="submit" class="solid">Check reply →</button><button type="reset" class="clear">Clear</button></div>
   <p id="answer-note" role="status">Only the four characters count. Leave out guest details. The check runs in your browser.</p>
   </form>
 </section>
 <section id="setup" class="start-grid">
   <div><small>02 &nbsp; / &nbsp; Your computer</small><h2>Start a chat without code.</h2>
   <p>LM Studio is the app. The model is a separate file it opens. If you have a local model already, start at step 3.</p>
   <p><a href="https://lmstudio.ai/docs/app/system-requirements">Check computer requirements ↗</a></p>
   <div class="systems">
    <details name="computer"><summary>Mac</summary><p>In About This Mac, check the chip and macOS version. LM Studio lists Apple silicon and macOS 14 or later. Intel Macs aren’t supported. With 8 GB, try a small model and a short chat.</p></details>
    <details name="computer"><summary>Windows</summary><p>Check System → About. LM Studio supports x64 with AVX2 and supported Windows ARM devices. If you’re unsure about the processor, check its specifications before downloading.</p></details>
    <details name="computer"><summary>Linux</summary><p>Check the supported Linux versions and the processor type. Choose the matching x64 or ARM64 AppImage. The official guide lists Ubuntu 20.04 or newer.</p></details>
   </div></div>
   <ol class="steps">
    <li><h3>Install the desktop app.</h3><p>Choose your computer on the <a href="https://lmstudio.ai/download">official LM Studio download page</a>. Open the app. Stay online for the first setup.</p></li>
    <li><h3>Pick one small model.</h3><p>Open <a href="https://lmstudio.ai/docs/app/basics/download-model">Discover</a>. Search for <code id="model-name">Qwen/Qwen2.5-0.5B-Instruct-GGUF</code>. Check the publisher is Qwen and look for <code>Q4_K_M</code>. Choose Download.</p>
    <button type="button" id="copy-model">Copy model name</button><span id="model-note" role="status"></span>
    <p>The <a href="https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/main/qwen2.5-0.5b-instruct-q4_k_m.gguf">model file is 491 MB</a>. Allow more room for the app and its runtime. File size alone won’t tell you whether it fits in memory.</p></li>
    <li><h3>Load it in Chat.</h3><p>Open a <a href="https://lmstudio.ai/docs/app/basics/chat">new chat</a>. Select the local model at the top. Let it load. If LM Studio needs a runtime, that’s the part that runs the model. Finish that download too.</p></li>
    <li><h3>Send one message.</h3><p>Use the <a href="#try">booking prompt above</a>. Bring the reply back here to check it. A wrong answer still tells you the model ran. One correct reply tells you very little about other bookings.</p></li>
   </ol>
 </section>
 <section class="start-grid help-first"><div><small>03 &nbsp; / &nbsp; Before you rely on it</small>
   <h2>Will it work offline?</h2><p>Keep this page open. Once the app, runtime and model are on your computer, try a fresh local chat when you’re offline. Leave web search and external tools off. Ask with a different invented code, such as <strong>0073</strong>.</p>
   <p>This page can check text you paste. It can’t see which model or network your app used.</p><a href="https://lmstudio.ai/docs/app/offline">What works offline ↗</a></div>
   <div class="systems"><h3>If you get stuck</h3>
    <details><summary>The download finished. Where is the chat?</summary><p>Open Chat, start a new conversation and pick the downloaded model. The file can sit on disk until you load it.</p></details>
    <details><summary>The model won’t load.</summary><p>Close other large apps and unload any other models. Try a shorter context, which means holding less text at once. Check that the model format and runtime match your machine.</p><a href="../learn/${s}#weights">Try the memory calculator →</a></details>
    <details><summary>My model gave me extra words.</summary><p>Start a new chat with only the sample. Ask for the code alone. If a spreadsheet turns 0042 into 42 after pasting, import that column as text.</p></details>
    <details><summary>I already use Ollama.</summary><p>Use the same prompt with your installed local model. To test a bigger set, compare the team selected for 12 hotel requests in two different orders.</p><a href="../local-lab/${s}#run">Open the Ollama test →</a></details>
   </div>
 </section>
 <section class="start-grid" id="context">
  <div><small>04 &nbsp; / &nbsp; Try an Ollama example</small>
   <h2>How much fits in one chat?</h2>
   <p>Ollama listed 8,192 tokens for the model. When I checked the running copy, I had 2,048. That gap can matter when you add a long file.</p>
   <p>Try the two settings. The plan includes the conversation, instructions, file and room for the reply. Both bars use the same scale.</p>
   <a href="../library/context-budget/${s}">Add up your own tokens →</a>
  </div>
  <div class="ctx-demo">
   <small>Same model &nbsp; / &nbsp; 8,192 listed</small>
   <div role="group" aria-label="Choose the loaded context" class="ctx-choices">
    <button type="button" data-size="2048" aria-pressed="true">2,048</button>
    <button type="button" data-size="4096" aria-pressed="false">4,096</button>
   </div>
   <p>Loaded <strong id="loaded-count">2,048</strong></p>
   <svg viewBox="0 0 8192 400" aria-hidden="true"><rect width="8192" height="400" fill="#fff"/><rect id="active-bar" width="2048" height="400" fill="#181816"/></svg>
   <p><label for="planned-tokens">Planned tokens</label> <strong id="planned-count">3,072</strong></p>
   <svg viewBox="0 0 8192 400" aria-hidden="true"><rect width="8192" height="400" fill="#fff"/><rect id="plan-bar" width="3072" height="400" fill="#6630ad"/></svg>
   <input type="range" id="planned-tokens" min="512" max="8192" step="512" value="3072">
   <output id="room-left" for="planned-tokens" aria-live="polite">Short by 1,024 tokens.</output>
  </div>
  <details class="ctx-more"><summary>Check the model on your computer</summary>
   <p>Run <code>ollama ps</code> while your model is loaded. Find its row and check <strong>CONTEXT</strong>. If no model appears, there is no active limit to compare.</p>
   <p>The optional <a href="../downloads/local-lab.zip" download>Local Lab download</a> includes a read-only check. The last number follows the slider. In the extracted folder, use your exact running tag and your own planned total.</p>
   <code id="ctx-cmd">python3 check.py --model smollm2:135m-instruct-q4_K_M --context 3072</code>
   <button type="button" class="outline" id="copy-ctx">Copy command</button> <span id="ctx-note" role="status"></span>
   <p>It reads the local <a href="https://docs.ollama.com/api/ps">running model list</a>. It sends no prompt and starts no model. A fit is an estimate. This cannot tell you whether a past chat lost text or which setting took effect.</p>
   <p>For this test I loaded SmolLM2 135M twice at each setting with Ollama 0.20.3. The command and API matched in all four checks. The slider changes the example only. <a href="https://github.com/ollama/ollama/issues/18229">Read the original question ↗</a></p>
  </details>
 </section>
 <div class="next"><a href="../learn/${s}">How a model works →</a><a href="../local-lab/${s}">See the 24 real replies →</a></div>
 <p class="byline">By Dinesh Babariya · 21 December 2026 · The two sample replies above are illustrations. The separate Local AI Lab experiment used SmolLM2.</p></article>`,null,{scripts:['first-chat.js'],css:'first-chat.css'});
}
