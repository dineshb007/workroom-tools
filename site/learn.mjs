import {read,repo} from '../library/catalogue.mjs';
import {esc as h} from './layout.mjs';
const tokens=JSON.parse(read('docs/token-examples.json'));
const steps=[
 ['Question','You supply the context.','The app puts your message together with the instructions, earlier messages and any files it includes. Here we use just three words.'],
 ['Tokens','Text becomes numbers.','A tokenizer splits text into pieces. Each piece has an ID. The IDs here come from o200k_base. Other models may split text differently.'],
 ['Attention','Words influence each other.','The model looks up a list of numbers for each ID and adds position information. Attention combines earlier signals. Changing “room” to “flight” changes what fits next.'],
 ['Scores','Several endings could fit.','Layers of maths turn those signals into scores for the next token. Higher scores get more probability. The three scores here are invented for this lesson.'],
 ['Answer','One token joins the prompt.','Try a different ending below. In a real chat, the model adds the chosen token, computes a new set of scores and repeats until a stop condition. A fluent reply can still be wrong.']
];
const examples=[['Room','My room is'],['Flight','My flight is'],['Sky','The sky is']];
const rankings=[['Claude Fable 5.2','Anthropic','max',62],['GPT-6.3 Astra','OpenAI','max',61],['Gemini 4 Neon','Google','xhigh',59],['Claude Opus 5.5','Anthropic','max',55],['Gemini 4 Carbon','Google','high',55],['GPT-6.2 Sol','OpenAI','max',54]];
const points=[{x:125,y:86},{x:371,y:86},{x:617,y:86}];
function diagram(){
 const chips=points.map(({x,y},i)=>`<g class="piece token${i}"><rect x="${x-100}" y="${y-46}" width="200" height="90" rx="20"/>
 <text x="${x}" y="${y-4}" class="word">${['My','room','is'][i]}</text><text x="${x}" y="${y+26}" class="number">${[5444,3435,382][i]}</text></g>`).join('');
 const wire=points.map(({x},i)=>`<path class="wire" d="M${x} 130 C${x} 205 371 140 371 202"/><path class="wire" d="M371 283 C371 335 ${x} 300 ${x} 363"/>`).join('');
 const choices=points.map(({x},i)=>`<g class="choice"><rect x="${x-100}" y="360" width="200" height="96" rx="22"/><text x="${x}" y="405" class="word">${['ready','small','quiet'][i]}</text><text x="${x}" y="437" class="number">${[64,24,12][i]}%</text></g>`).join('');
 return `<svg class="flowchart" viewBox="0 0 742 492" role="img" aria-labelledby="flow-title flow-body"><title id="flow-title">From three tokens to one possible ending</title><desc id="flow-body">The model turns three tokens into context, then scores possible next tokens.</desc>
 <defs><pattern id="dotgrid" width="21" height="21" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.35" fill="#ccc9bb"/></pattern></defs>
 <rect width="742" height="492" rx="18" fill="url(#dotgrid)"/>${wire}${chips}
 <g class="chip"><rect x="160" y="208" rx="22" width="422" height="80" fill="#171725"/><rect x="160" y="201" rx="22" width="422" height="80" fill="#fffdf5"/>
 ${Array.from({length:6},(_,i)=>`<rect class="unit" x="${182+15*i}" y="${221+6*(i%3)}" width="9" height="${40-12*(i%3)}" rx="4" fill="#ff662f"/>`).join('')}
 <text x="415" y="251" class="word" id="chip-label">Language model</text></g>${choices}</svg>`;
}
export function learn({page,put,s}){
 put('learn.css',read('site/learn.css'));
 put('learn.js',"'use strict';\n(()=>{\nconst phrases="+JSON.stringify(tokens.phrases)+';\n'+read('site/learn.js')+'\n})();\n');
 const html=`<article class="lesson">
 <div class="lesson-title"><small>An interactive guide / 01</small><h1>How does AI work<span>?</span></h1>
 <p>Follow a few words through a language model. Change the question and see how the answer changes.</p></div>
 <section class="lab" id="walk" data-stage="0"><div class="console"><div class="stage-pills" aria-label="Choose a prompt">${examples.map(([name,value],i)=>`<button data-prompt="${i}" aria-pressed="${!i}">${value}…</button>`).join('')}</div>
 ${diagram()}<p class="sentence" id="sentence">My room is <b>…</b></p></div>
 <div class="explain"><div><small id="step-no">01 / 05</small><div id="step-text" aria-live="polite">${steps.map(([label,heading,text],idx)=>`<div class="stage" ${idx?'hidden':''}><h2>${heading}</h2><p>${text}</p></div>`).join('')}</div></div>
 <div><div class="step-list">${steps.map(([l],i)=>`<button aria-label="Step 0${i+1}, ${l}" data-step="${i}" aria-pressed="${!i}">0${i+1}</button>`).join('')}</div>
 <div class="stage-controls"><button id="prev" class="outline" disabled aria-label="Previous step">←</button><button id="advance" class="solid">Next step →</button><button id="play">Play</button></div></div></div></section>
 <p class="fine">Teaching model · The token IDs are real. The paths, example words and probabilities illustrate the process. Nothing is sent to an AI service.</p>
 <section class="split"><div><small>02 / The next word</small><h2>Is there one right answer?</h2><p>A score is a preference for one continuation. Temperature changes how strongly those preferences matter. Lower it and the top choice stands out. Raise it and other options get a chance.</p><p>Probability here measures a choice in our three-option example. It says nothing about whether your actual room is ready.</p></div>
 <div class="experiment"><label for="temperature">Temperature <output id="degrees" for="temperature">1.0</output></label>
 <input id="temperature" type="range" min="0.2" max="2" value="1" step="0.1">
 <div id="probabilities" class="bars">${[0,1,2].map(i=>`<div><span></span><progress max="1" value="0"></progress><b></b></div>`).join('')}</div>
 <button id="another" class="solid">Pick a token →</button><p id="sampled" role="status"></p></div></section>
 <section class="split"><div><small>03 / Real tokens</small><h2>Two towels or 2?</h2><p>Spelling, spaces and language affect how text splits. Try these samples. A dot before a word shows a space. The number underneath is the ID for that piece.</p><p>These are exact counts for the selected text in <code>o200k_base</code>. A full chat can include other tokens for roles, history and tools.</p></div>
 <div class="experiment"><label for="phrase">Choose a phrase</label><select dir="auto" id="phrase">${tokens.phrases.map(({text},i)=>`<option value="${i}" dir="auto">${h(text.replace(/^ /,'·'))}</option>`).join('')}</select><div id="pieces"></div><p role="status" id="token-count"></p>
 <a href="../library/context-budget/${s}">Check your context limit →</a></div></section>
 <section class="split"><div><small>04 / Hardware</small><h2>CPU, GPU and memory.</h2><p>A CPU handles many kinds of work, such as reading your request and coordinating tasks. A GPU has many smaller units that can do similar calculations at the same time. Both can run models.</p>
 <p>Here each tile is one multiplication. Try completing 64 independent jobs using four lanes and then sixteen. The illustration uses equal steps. Real performance also depends on memory traffic, batch size and software.</p></div>
 <div class="experiment hardware"><div class="stage-pills"><button aria-pressed="true" data-lanes="4">4 lanes</button><button aria-pressed="false" data-lanes="16">16 lanes</button></div>
 <div id="tile-grid" aria-hidden="true">${'<i></i>'.repeat(64)}</div>
 <p id="ticks" role="status"></p><div class="actions"><button id="tick" class="solid">One step →</button><button id="reset-grid" class="outline">Reset</button></div></div></section>
 <section class="split"><div><small>05 / Training and memory</small><h2>What’s inside a model?</h2><p>Training adjusts numbers called weights using many examples. When you ask a question, inference uses those weights to generate an answer. An ordinary reply doesn’t retrain the model.</p><p>The context window is what can fit in one request. A cache can save earlier calculations so the model can reuse them. A long conversation takes more space.</p></div>
 <div class="experiment"><label for="weights">Parameters in billions <output id="billions">8</output></label>
 <input id="weights" type="range" value="8" min="1" max="70" step="1"><label for="depth">Bits per weight</label>
 <select id="depth"><option>16</option><option>8</option><option selected>4</option></select><p class="memory" id="memory" role="status"></p>
 <p>Ideal weight size in decimal GB. Allow extra room for the cache, file format and app. A smaller file can still exceed available memory.</p><a href="../first-chat/${s}">Run your first chat without code →</a></div></section>
 <section class="split"><div><small>06 / Frontier models</small><h2>Which models lead?</h2><p>Here’s one independent snapshot from 18 December 2026. The Artificial Analysis Intelligence Index v5.1 combines nine evaluations. The scores are index points. Settings in brackets matter.</p>
 <p>A one-point gap on this list might mean little for your project. Take a few real tasks, remove private information and compare the results, response times and cost.</p><a href="https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5-1">Method and dated results ↗</a></div>
 <div class="experiment rank"><small>Index v5.1 / Launch snapshot</small>${rankings.map(([model,lab,mode,score])=>`<p><span><strong>${model}</strong> <small>(${mode})</small><br>${lab}</span><b>${score}</b></p>`).join('')}</div></section>
 <section class="split"><div><small>07 / Quick check</small><h2>Ready for a real test?</h2><p>A model returns valid JSON for every hotel request. What would you check next?</p></div>
 <div class="experiment quiz"><button data-quiz="0">Only check that the file opens</button><button data-quiz="1">Compare each answer with the right team</button><button data-quiz="2">Choose the longest answer</button><p role="status" id="quiz-reply"></p><a href="../local-lab/${s}">See the 24 recorded answers →</a></div></section>
 <details class="fold"><summary>Read the five steps without animation</summary><ol>${steps.map(([,title,body])=>`<li><strong>${title}</strong> ${body}</li>`).join('')}</ol></details>
 <div class="resources"><span>Read further</span><a href="https://developers.google.com/machine-learning/crash-course/llm/transformers">Transformers ↗</a>
 <a href="https://github.com/openai/tiktoken">tiktoken ↗</a><a href="${repo}/blob/main/docs/token-examples.json">Token examples ↗</a><a href="https://huggingface.co/blog/how-to-generate">Picking tokens ↗</a>
 <a href="https://aws.amazon.com/compare/the-difference-between-gpus-cpus/">CPU and GPU ↗</a><a href="https://huggingface.co/docs/transformers/en/kv_cache">Attention cache ↗</a></div>
 </article>`;
 page('learn','How AI works for beginners — an interactive guide','Change a prompt, explore real token IDs, compare processor lanes and see why correct formatting can hide wrong answers.',html,null,{scripts:['learn.js'],css:'learn.css'});
}
