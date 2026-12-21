import {esc as h} from './layout.mjs';
import {read,repo} from '../library/catalogue.mjs';

function summary(errors) {
 const select = name => errors.filter(([code])=>code===name).map(([,i])=>i).join(', ');
 return [select('InvalidQuotes'),select('TooManyFields')];
}

export function csvRows({page,put,s}) {
 const data=JSON.parse(read('docs/csv-rows/examples.json'));
 const initial=data.find(x=>x.blank && x.split);
 const [quote,extra]=summary(initial.modes.whole.original);
 const fileLines=initial.input.split('\n').map((line,i)=>`<li class="${i+1===initial.line?'fault':''}"><span>${i+1}</span><code>${h(line || 'Empty line')}</code></li>`).join('');
 const script=read('site/rows-view.js');
 put('csv-rows.js',`'use strict';\n(()=>{\nconst examples=${JSON.stringify(data)};\n${summary.toString()}\n${script}\n})();\n`);
 put('csv-rows.css',read('site/csv-rows.css'));
 page('csv-rows','Which CSV row do I fix? A Papa Parse example',
  'See why a bad quote and an extra field point to different rows. Try a hotel order, get a local row checker and repeat the tests with Papa Parse 5.7.2.',
  `<article class="row-study">
  <div class="row-intro">
    <small>Data / Field note 10</small>
    <h1>Which row do I fix<span>?</span></h1>
    <p>A hotel order has a broken quote and an extra field. The importer gives me two row numbers. Both warnings belong to the order for a key.</p>
  </div>
  <section class="row-bench" aria-label="CSV comparison">
    <div class="row-options" hidden>
      <label><input type="checkbox" id="row-blank" checked> Add a blank line</label>
      <label><input type="checkbox" id="row-split" checked> Split “Tea tray” over two lines</label>
      <button id="row-save" type="button">Save this CSV ↓</button>
    </div>
    <div class="row-stage">
      <div class="row-paper">
        <h2>orders.csv <span>Original file</span></h2>
        <ol id="row-code" aria-label="Physical lines in the example">${fileLines}</ol>
        <div class="row-map"><span>File line <b id="row-number">${initial.line}</b></span><span>Data row <b>2</b></span><span>Array index <b>1</b></span></div>
      </div>
      <div class="row-readout">
        <div class="row-modes" role="group" aria-label="How to read the file" hidden>
          <button type="button" data-reading="whole" aria-pressed="true">Whole file</button>
          <button type="button" data-reading="chunk" aria-pressed="false">In chunks</button>
          <button type="button" data-reading="step" aria-pressed="false">By row</button>
        </div>
        <p id="row-mode">Read the whole file in one go.</p>
        <table>
          <caption class="sr">Array indexes reported for the order with ID 2</caption>
          <thead><tr><td></td><th scope="col">Bad quote</th><th scope="col">Extra field</th></tr></thead>
          <tbody><tr><th scope="row">Papa Parse<small>5.7.2</small></th><td id="row-q">${quote}</td><td id="row-f">${extra}</td></tr>
          <tr><th scope="row">Test patch<small>Experimental</small></th><td id="row-fix-q">1</td><td id="row-fix-f">1</td></tr></tbody>
        </table>
        <p id="row-note" role="status" aria-atomic="true">The key is on line 5. The quote warning counts the header and blank line. The extra field warning skips both.</p>
      </div>
    </div>
  </section>
  <p class="row-foot">Recorded results from Papa Parse 5.7.2 with a header and skipped empty lines. Array indexes start at zero. The file uses invented orders.</p>
  <div class="row-details">
   <section>
    <h2>Start with the order ID.</h2>
    <p>Read the first column. Order 1 takes up two lines when “Tea tray” is split. The next line is blank. Order 2 is still the second item in the list.</p>
    <p>In <code>"Key"x"</code>, the x follows what looks like a closing quote. The order also has four fields under three headings. Check the original order before deciding what to change.</p>
    <p>For an import preview, I count each row as the library hands it to me. The free helper reports that number and the warning codes. It runs locally with the released library.</p>
    <div class="actions"><a class="solid" href="../downloads/csv-rows.zip" download>Get the helper and tests ↓</a><a href="../csv-locator/${s}">Find a line in your CSV →</a></div>
    <p class="row-foot">The separate CSV locator counts blank records. Use its line and column to find the text. The helper counts only the rows returned by this import.</p>
   </section>
   <section id="results">
    <h2>Two ways to count.</h2>
    <p>One person wants to find a record in the source file. Another wants to highlight an item in the imported list. I tested the second job. The patch also waits for a complete record before it reports a quote problem.</p>
    <p>I made 144 files with deliberate mistakes. I checked each one 13 ways. The original reader matched my expected warning codes, counts and positions in 368 of 1,872 checks. The test patch matched all 1,872. Both returned the same data in each comparison.</p>
    <p>These tests cover selected errors. The patch changes what <code>row</code> means. A discarded line or header has no data index. The helper can miss issues on rows the library never returns.</p>
    <a href="${repo}/tree/main/docs/csv-rows">Repeat the experiment ↗</a>
   </section>
  </div>
  <section class="row-sources">
   <h2>Where this started</h2>
   <p><a href="../csv-notes/${s}">The first example</a> came from reports in <a href="https://github.com/mholt/PapaParse/issues/432">2017</a> and <a href="https://github.com/mholt/PapaParse/issues/929">2022</a>. Earlier proposals by <a href="https://github.com/mholt/PapaParse/pull/1166">sergioperezcheco</a> and <a href="https://github.com/mholt/PapaParse/pull/1169">Trunal2005</a> address record numbers and unfinished chunks. This is my own experiment with the <a href="https://www.papaparse.com/docs">Papa Parse API</a>.</p>
   <p class="row-foot">Dinesh Babariya · Creative Dinesh · 21 December 2026 · Tested with Codex</p>
  </section></article>`,null,{scripts:['csv-rows.js'],css:'csv-rows.css'});
}
