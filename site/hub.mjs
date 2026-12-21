import {writeFileSync as write,mkdirSync} from 'node:fs';
import {esc as h,stamp} from './layout.mjs';
import {repo,home,groups,all,extras,primary,skillTotal,wrapped,read} from '../library/catalogue.mjs';
import {board} from './problems.mjs';
import {editorial} from './articles.mjs';
import {checks,checkCommand} from './checks.mjs';
export {all,checks};
const pages=JSON.parse(read('docs/fieldbook-pages.json'));
function fieldbook(t,base){
 const n=pages[t.id];
 if(!Number.isInteger(n))return '';
 return `<a class="fieldbook" href="${base}workroom-fieldbook.pdf#page=${n}">Worked example · PDF p. ${n}</a>`;
}
export const title='Workroom — '+all.length+' free tools, AI guides and agent skills';
export const description='Check a booking, fix a CSV, test local AI or prepare a video. Free browser tools with worked examples, downloadable skills and open source code by Dinesh Babariya.';
const dl=(link,label,cls='outline')=>`<a class="${cls}" download href="${link}">${h(label)} ↓</a>`;
export function header(base,s,slug){
 const link=(path,label)=>`<a href="${base}${path?path+'/':''}${s}"${slug===path?' aria-current="page"':''}>${label}</a>`;
 return `<header class="hub-nav"><a href="${base}${s||'./'}" class="brand"><b>CD</b> <span>creative<br>dinesh.</span><i class="sr"> Workroom home</i></a>
 <nav aria-label="Main"><a href="${base}${s}#directory">Tools</a>${link('skills','Skills')}${link('learn','Learn AI')}${link('research','Research')}${link('problems','Open problems')}</nav>
 <a class="solid hire" href="${base}problems/${s}?type=project#share">Work with me ↗</a></header>`;
}
export function footer(base,s,slug){
 return `<footer><span>Built by <a href="https://creativedinesh.com/">Dinesh Babariya</a> · Dubai</span>
 <a href="${base}local-lab/${s}">Local AI Lab</a><a href="${base}problems/${s}#share">Report a problem</a>
 ${s?'':dl(base+'downloads/workroom-source.zip','Source code')}<a href="${repo}" rel="noreferrer">GitHub ↗</a><a href="https://pixelzeus.com/">Pixel Zeus ↗</a></footer>`;
}
function directory(s,skills=false){
 const items=skills?[...extras,...all]:all;
 const kind=skills?'skill':'tool',values=[...new Set(items.map(t=>t.group))];
 const cards=items.map((t,i)=>{
  const label=String(i+1).padStart(3,'0');
  const url=skills?'../'+(t.path||'skills/')+s:t.path+s;
  const info=`<small>${label} / ${h(t.group)}</small><h3>${h(t.title)}</h3><p>${h(t.summary||t.prompt)}</p>`;
  const attrs=`data-entry="${h(t.group)}" data-key="${t.id}"`;
  if(skills)return `<article class="kit" ${attrs}>${info}<div class="actions">${dl('../downloads/'+t.id+'.zip','Skill ZIP')}${t.path?`<a href="${url}">Try it →</a>`:`<a href="${repo}/tree/main/skills/${t.id}">Read instructions ↗</a>`}</div></article>`;
  return `<a class="entry-link" ${attrs} href="${url}">${stamp(t)}<div>${info}</div><span aria-hidden="true">↗</span></a>`;
 });
 return `<section id="directory"><h2 class="sr">${skills?'All agent skills':'All browser tools'}</h2>
 <form id="lookup" role="search" data-kind="${kind}"><label><span class="sr">Search for a ${kind}</span><input type="search" id="find" placeholder="Search ${items.length} ${kind}s, e.g. CSV or video" autocomplete="off"></label>
 <label><span class="sr">Choose a field</span><select id="sort-group"><option value="">All fields</option>${values.map(v=>`<option>${h(v)}</option>`).join('')}</select></label>
 <button type="button" data-reset>Clear</button><output id="found">${items.length} ${kind}s</output></form>
 <p hidden id="no-results">No matches. <button data-reset>Clear filters</button> or <a href="${skills?'../':''}problems/${s}#share">suggest a ${kind}</a>.</p>
 <div class="${skills?'kits':'entries'}">${cards.join('\n')}</div></section>`;
}
export function landing(s){
 const offline=s?'':dl('downloads/workroom-offline.zip','Get offline copy');
 return `<section class="hero main-hero"><div><span class="eyebrow">Creative Dinesh &nbsp; / &nbsp; Dubai</span>
 <h1>Workroom<span>.</span></h1><p>${all.length} free tools for real jobs. Find a broken row, plan a shoot or check a booking. Your files stay in your browser.</p>
 <div class="actions"><a class="solid" href="#directory">Find a tool ↓</a>${offline}<a href="workroom-fieldbook.pdf">114 examples (PDF) ↗</a></div></div>
 <div class="deck" aria-hidden="true">${[1,2,0].map(i=>stamp(primary[i])).join('')}</div></section>
 <div class="portals"><a href="local-lab/${s}"><small>For developers</small><strong>Test a local AI model ↗</strong></a>
 <a href="learn/${s}"><small>Interactive guide</small><strong>How does AI work? ↗</strong></a>
 <a href="skills/${s}"><small>Claude &amp; Codex</small><strong>Get ${skillTotal} free skills ↗</strong></a></div>
 ${directory(s)}<div class="next"><a href="pixel-animation/${s}">Play Pixel Zeus Universe →</a><a href="research/${s}">Read the experiments →</a><a href="problems/${s}#share">What should I build next? ↗</a></div>`;
}
function skillsPage(s){
 return `<section class="opening"><small>Free downloads / Claude &amp; Codex</small><h1>One job at a time<span>.</span></h1>
 <p>A skill is a short set of instructions for an AI assistant. Pick the job you need, read the instructions and try the included example first.</p>
 <div class="actions">${dl('../downloads/workroom-skills.zip','All '+skillTotal+' skills','solid')}${dl('../downloads/templates.zip','Starter templates')}<a href="#directory">Find a skill ↓</a></div></section>
 <div class="guides"><article><h2>Claude</h2><p>Download one ZIP. In Claude’s skills settings, use the upload option if it’s available. For Claude Code, unpack the folder inside <code>.claude/skills/</code> in your project.</p><a href="https://support.claude.com/en/articles/12512180-use-skills-in-claude">Upload help ↗</a> · <a href="https://code.claude.com/docs/en/skills">Claude Code ↗</a></article>
 <article><h2>Codex</h2><p>Extract the chosen folder into <code>.agents/skills/</code> inside your project. Check for <code>SKILL.md</code> directly inside it. Start a fresh session and ask for the skill by name.</p><a href="https://learn.chatgpt.com/docs/build-skills">Codex instructions ↗</a></article>
 <article><h2>No assistant?</h2><p>Every calculator has a browser version. The downloadable scripts use Node 20+ or Python 3.10+. The ZIPs are free. Your AI provider may have its own charges and data policies.</p><a href="../${s}#directory">Browse the tools →</a></article></div>
 <details class="fold"><summary>Try one example and check the answer</summary><p>Extract <strong>payment-match.zip</strong>. From its folder run <code>node scripts/run.mjs --sample</code>. The example matches one payment. Ask your assistant to explain the other rows without editing the ledger. For the full collection, unpack it first and choose individual skills. Review scripts before running them and use fictional data with cloud assistants.</p></details>
 ${directory(s,true)}`;
}
export function numberCheck(s){
 return `<h2 id="check">Try it with a stock count</h2>
 <p>The batch on the label is <strong>9007199254740995</strong>. With Node.js 20 or newer, run these commands one at a time. The first prints the label as text. The second reads those same digits as a JSON number.</p>
 <pre><code>node -p "'9007199254740995'"
node -p "JSON.parse('9007199254740995')"</code></pre>
 <p>The first ends in <strong>995</strong>. The second ends in <strong>996</strong>. The number has already changed before you save or send the reply. Two nearby integers can share one JavaScript number at this size.</p>
 <p><a href="../json-extract/${s}?example=check#after">Try the original stock count →</a> Check the text of the output. Keeping the original digits in the file helps, but the next app can still round them. When you control the format, send the batch as a quoted string and read it as text.</p>`;
}
function practice(t,base,s){
 const c=checks[t.id];
 const line=checkCommand.split(' ').map(word=>'<span>'+h(word)+'</span>').join(' ');
 return `<section class="practice" id="check" aria-labelledby="check-title">
 <div><span class="eyebrow">Second example</span><h2 id="check-title">${h(c.question)}</h2>
 <p>${h(c.answer)}</p>
 <a hidden id="try-check" class="outline" data-case="${h(JSON.stringify(c.input))}" href="${s}?example=check#after" target="_blank" rel="noopener">Try in a new tab ↗</a></div>
 <div class="local-check"><h2>Run the same check locally</h2>
 <p>Unzip <a download href="${base}downloads/${t.id}.zip">${t.id}.zip</a>. Open the folder containing <code>SKILL.md</code> in Terminal or Command Prompt. Use Node.js 20 or newer.</p>
 <div class="check-command"><code id="check-command">${line}</code><button type="button" hidden id="copy-command">Copy command</button></div>
 <span class="sr" role="status" id="command-status"></span>
 <p>Look for <strong>${h(c.headline)}</strong> in the result.</p>
 <details><summary>Using PowerShell?</summary><code>cmd /c "${line}"</code></details>
 </div></section>`;
}
export function extendTool(html,t,base,s){
 const isCsv=['csv-locator','headerless-csv'].includes(t.id);
 return html.replace('<section class="notes">',`<div class="kit-line">${dl(base+'downloads/'+t.id+'.zip','Get the agent skill')}<a href="${base}skills/${s}">How to install</a>${fieldbook(t,base)}${t.id==='subtitle-sync'?`<a href="${base}last-ferry/${s}" target="_blank" rel="noopener">Try the Last Ferry film ↗</a><a href="${base}srt-precision/${s}">The 1 ms timing test →</a><a href="${base}caption-order/${s}">Check Arabic caption order →</a>`:''}${t.id==='csv-locator'?`<a href="${base}csv-rows/${s}">Which row do I fix? →</a>`:''}${isCsv?`<a href="${base}csv-notes/${s}">The original CSV reports →</a>`:''}</div><section class="notes">`)
 .replace('<div class="resources">',practice(t,base,s)+'<div class="resources">')
 .replace('https://creativedinesh.com/#contact',base+'problems/'+s+'?type=project#share');
}
function field([name,label,type,value,low,high]){
 const attrs=`name="${name}" required`;
 const ph=h(String(value).slice(0,type==='textarea'?110:45));
 let control;
 if(type==='select')control=`<select ${attrs}><option value="">Choose</option>${low.map(val=>`<option>${h(val)}</option>`).join('')}</select>`;
 else if(type==='textarea')control=`<textarea ${attrs} rows="5" maxlength="30000" spellcheck="false" placeholder="${ph}"></textarea>`;
 else {
  const numeric=type==='int'||type==='number';
  const limits=numeric?`step="${type==='int'?'1':'any'}" min="${low}" max="${high}"`:type==='date'?'min="1900-01-01" max="2199-12-31"':'maxlength="300"';
  control=`<input type="${numeric?'number':type}" ${attrs} ${limits} placeholder="${ph}">`;
 }
 return `<div class="field ${['textarea','text'].includes(type)?'wide':''}"><label>${h(label)}${control}</label></div>`;
}
function detail(t,group,i,s){
 const related=group.list[(i+1)%group.list.length];
 const tone=t.group==='Clinic administration'?'Only use totals and fictional examples. Leave out patient details.':'Your inputs stay on this device.';
 return `<section class="intro">${stamp(t)}<div><small>${h(t.group)} / Workroom</small><h1>${h(t.title)}<span>${t.title.endsWith('?')?'':'.'}</span></h1><p>${h(t.summary)}</p></div></section>
 <div class="workbench"><form id="quick" data-tool="${t.id}" autocomplete="off" spellcheck="false">
 <div class="formtop"><h2>Inputs</h2><div><button type="button" data-example>Use sample</button><button type="button" id="clear">Clear</button></div></div>
 <div class="fields">${t.fields.map(field).join('')}</div>
 <div class="submit"><button class="solid" type="submit">Get result →</button><small>Local only</small></div>
 <p id="notification" role="status" tabindex="-1"></p></form>
 <section class="out" aria-label="Result">
 <div id="before-run"><small>Try it first</small><h2>${h(t.prompt)}</h2><button data-example class="outline">Run example →</button><p>${tone}</p></div>
 <div id="results" hidden><h2 id="result-title" tabindex="-1">Your result</h2><dl id="values"></dl>${t.id==='booklet-page-pairs'?'<div id="sheet-map"></div>':''}<div class="actions">
 <button class="solid" id="save">Save text ↓</button><button class="outline" id="copy">Copy</button><button class="outline" id="save-json">JSON ↓</button><button class="outline" id="print">Print</button></div>
 <textarea id="copy-output" aria-label="Copy result" hidden readonly></textarea><p role="status" id="result-status"></p></div></section></div>
 <div class="kit-line">${dl('../../downloads/'+t.id+'.zip','Get the agent skill')}<a href="../../skills/${s}">How to install</a>${fieldbook(t,"../../")}<a href="${repo}/blob/main/library/${group.slug}.mjs">Source code ↗</a></div>
 ${t.id==='context-budget'?'<p>Using Ollama? Read the CONTEXT column in <code>ollama ps</code> while the model is running. <a href="../../first-chat/'+s+'#context">Try the same model with two different limits →</a></p>':''}
 <section class="notes"><div><h2>How to use it</h2><ol>${t.steps.map(step=>`<li>${h(step)}</li>`).join('')}</ol></div>
 <div><h2>Check your example</h2><p>${h(t.example[0])} &nbsp;·&nbsp; <strong class="sample-check">${h(t.example[1])}</strong></p><p>${h(t.limit)}</p></div></section>
 <div class="next"><a href="../${related.id}/${s}">Also try ${h(related.title)} →</a><a href="../../problems/${s}?type=project#share">Need this in your workflow? ↗</a></div>`;
}
export function expand({root,page,suffix:s,web}){
 const put=(name,content)=>write(root+'/'+name,content);
 mkdirSync(root+'/library',{recursive:true});
 put('directory.js',read('library/directory.js'));
 put('library/booklet.css',read('library/booklet.css'));
 let css=read('site/hub.css');
 for(const group of groups){
  css+=`.group-${group.slug}{--tint:color-mix(in srgb,${group.color} 24%,white)}`;
  const visual=group.slug==='design'?read('library/booklet.js'):'';
  put('library/'+group.slug+'.js',"'use strict';\n(()=>{\n"+wrapped(group)+visual+read('library/interface.js')+'\n})();\n'+read('site/share.js'));
  group.list.forEach((t,i)=>page(t.path.slice(0,-1),t.title,t.summary,detail(t,group,i,s),t,{scripts:['library/'+group.slug+'.js'],css:t.id==='booklet-page-pairs'?'library/booklet.css':null}));
 }
 put('hub.css',css);
 page('skills',skillTotal+' free agent skills for Claude and Codex','Download individual skills, tested examples and editable templates for your project.',skillsPage(s),null,{scripts:['directory.js'],type:'CollectionPage'});
 board({page,put,s,web});
 editorial({page,put,s,web,root});
}
