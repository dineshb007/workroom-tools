import {repo,read} from '../library/catalogue.mjs';
export function board({page,put,s,web}){
 put('problems.js',read('site/problems.js'));
 const html=`<section class="opening"><small>Workroom / Community</small>
 <h1>Open problems<span>.</span></h1><p>What still takes too long? Show me one small example. I’ll look for a way to make the job easier.</p>
 <div class="actions"><a class="solid" href="#share">Share a problem ↓</a><a href="?type=project#share" class="outline">Discuss a project</a><a href="#community">Read public reports ↓</a></div></section>
 <section class="board"><h2>From the workshop</h2><p>These are my research notes. A tool here can help with an issue while the original project still has it open.</p>
 <div class="case-grid">
 <article><small>Tested / Arabic captions</small><h3>Why did the full stop move?</h3><p>One line break changed the punctuation. Download the comparison files and check your player.</p><a href="../caption-order/${s}">Try the captions →</a></article>
 <article><small>Tested / Design</small><h3>Why did the sail move?</h3><p>Closing an SVG path moved a sail 40 units. Compare two fixes, then try a path from your own drawing.</p><a href="../svg-path/${s}">Try the drawing →</a></article>
 <article><small>Tested / Hospitality</small><h3>Is the room free?</h3><p>One calendar says the stay is active. The other says cancelled. A count of zero overlaps can hide this.</p><a href="../booking-overlap/${s}?example=cancelled">Check the cancellation →</a> <a href="../booking-overlap/${s}?example=moved">Try a date change →</a></article>
 <article><small>Tested / Local AI</small><h3>Why won’t my file fit?</h3><p>The model lists 8,192 tokens. The running copy has room for 2,048. Check the active limit and leave space for an answer.</p><a href="../first-chat/${s}#context">Check the limit →</a></article>
 <article><small>Tested / Video</small><h3>Can you spot 3 ms?</h3><p>Two captions share a fraction of a second. See the overlap and download a timing report without the dialogue.</p><a href="../subtitle-sync/${s}?example=overlap">See both captions →</a></article>
 <article><small>Tested / Print</small><h3>Where do the blanks go?</h3><p>Keep page 14 on the back cover of a folded booklet. Try the numbered proof on one sheet before printing the artwork.</p><a href="../library/booklet-page-pairs/${s}">Plan a booklet →</a></article>
 <article><small>Tested / Data</small><h3>Why did my ID change?</h3><p>A long ID can change by one when software reads it as a number. Try both versions and compare the last digit.</p><a href="../json-study/${s}">Check the number →</a></article>
 <article><small>Open / Local AI</small><h3>Why does the team change?</h3><p>Two models changed their answers when I reversed the team list. Does yours? Try the same 12 requests.</p><a href="../team-order/${s}">Compare two models →</a></article>
 <article><small>Tested workaround / CSV</small><h3>Two warnings. Which line?</h3><p>Headers and quoted line breaks change the numbering. The locator reports the physical line and data row separately.</p><a href="../csv-notes/${s}">See the files and results →</a></article>
 <article><small>Open / Maths</small><h3>Is this matrix valid?</h3><p>A triangular solver expects zeros below the diagonal. How much time would a check add?</p><a href="../matrix-notes/${s}">Read the benchmark →</a></article></div></section>
 <section class="board" id="community"><h2>Community reports</h2><p>Read public issue titles from GitHub. Reports come from contributors and may still need checking.</p>
 <div class="actions"><button id="fetch" class="outline">Load public issues</button><a href="${repo}/issues">All public issues ↗</a><a href="${repo}/issues?q=is%3Aissue%20is%3Aclosed">Closed reports ↗</a></div>
 <p id="load-state" role="status">This button contacts GitHub to fetch up to 30 open reports. Your form stays separate.</p><ul id="public-list"></ul></section>
 <section class="workbench share" id="share">
 <div><small>Start a conversation</small><h2>What’s getting in the way?</h2><p>Give me the smallest example you can share. A made-up example is ideal. For a project, tell me who needs it and what you’d like to change.</p>
 <p>Keep names, patient details, private files, access links, account numbers, keys and passwords out. This board covers work processes and research. It cannot provide medical advice or urgent support.</p>
 <p>Public reports appear on GitHub under your username. You can follow the discussion there. Project requests go to Dinesh by email.</p>
 <p><a href="mailto:dineshbabariya007@gmail.com">Email Dinesh directly ↗</a></p></div>
 <div><form id="ask" autocomplete="off"><div class="fields">
 <div class="field wide"><label>What do you need?<select name="route" aria-describedby="where"><option value="issue">Share an open problem on GitHub</option><option value="bug">Report a tool issue on GitHub</option><option value="private">Ask a question by email</option><option value="project">Discuss a project by email</option></select></label><p id="where" role="status"></p></div>
 <div class="field wide"><label>Field<select name="field">${['Software development','AI and models','Design','Mathematics','Scientific research','Clinic administration','Hospitality','Architecture and engineering','Media and photography','Office and accounts','Something else'].map(v=>'<option>'+v+'</option>').join('')}</select></label></div>
 <div class="field wide"><label>Short title<input name="subject" dir="auto" maxlength="86" required placeholder="Two CSV warnings point to different rows"></label></div>
 <div class="field wide"><label>What happens now?<textarea name="detail" dir="auto" required maxlength="600" rows="4" placeholder="Describe the steps with a fictional example."></textarea></label></div>
 <div class="field wide"><label>What should happen instead?<textarea name="expected" dir="auto" required maxlength="350" rows="3" placeholder="I need the exact file line before I can fix it."></textarea></label></div>
 </div><p id="ask-error" role="alert"></p><div class="actions"><button class="solid" id="review" type="submit">Review message →</button><button type="reset" class="outline">Clear text</button></div></form>
 <div id="preview" class="out" hidden><h3 tabindex="-1" id="route-title"></h3><pre id="draft" dir="auto"></pre><p id="instructions"></p><div class="actions"><a class="solid" id="send" rel="noreferrer"></a><button id="copy-draft" class="outline">Copy text</button><button id="edit-draft" class="outline">Edit</button></div><p id="draft-message" role="status"></p></div>
 </div></section>`;
 page('problems','Open problems and project enquiries','Browse reports, share a reproducible problem on GitHub or discuss a project privately with Creative Dinesh.',html,null,{scripts:['problems.js'],type:'CollectionPage'});
}
