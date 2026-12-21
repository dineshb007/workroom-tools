import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tools} from './site/catalog.mjs';
import {esc,directory,toolPage} from './site/layout.mjs';
import {report} from './tests/benchmark.mjs';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const load=f=>read(f,'utf8');
const links=JSON.parse(load('site/discussions.json'));
const onPages=process.argv.includes('--pages');
const web=onPages || process.argv.includes('--web');
const suffix=web?'':'index.html';
const full=process.argv.includes('--full');
const hub=full?await import('./site/hub.mjs'):null;
const stage=process.env.WORKROOM_STAGE||'ship';
if(!/^ship(?:-[a-zA-Z0-9_-]+)?$/.test(stage))throw Error('Use a dedicated build directory.');
const root=full?stage+(web?'/pages':'/offline/Workroom'):onPages?'pages':web?'web':'dist';
const githubSite='https://dineshb007.github.io/workroom-tools/';
const site=onPages || !web?githubSite:'https://creativedinesh.com/tools/workroom/';
const source=process.env.PUBLIC_REPO||'https://github.com/dineshb007/workroom-tools';
if (source && !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(source)) throw Error('Supply the public GitHub repository URL only.');
const profile='https://github.com/dineshb007';
const author={'@type':'Person',name:'Dinesh Babariya',url:'https://creativedinesh.com/',sameAs:[profile]};
const fromArchive=process.argv.includes('--archive');
mkdirSync(root,{recursive:true});
if(onPages){
 write(root+'/.nojekyll','Static Workroom build\n');
 write(root+'/workroom.png',read('docs/workroom.png'));
}
const bundle=['lib/calendar.mjs','lib/locations.mjs','lib/subtitles.mjs','lib/tables.mjs','lib/meeting.mjs','lib/studio.mjs','lib/json.mjs','site/catalog.mjs','site/interface.js']
  .map(p=>load(p).replace(/^export /gm,'')).join('\n');
write(root+'/workroom.js',"'use strict';\n(()=>{\n"+bundle+'\n})();\n'+(full?load('site/share.js'):''));
write(root+'/style.css',load('site/style.css')+tools.map(t=>`.tone-${t.icon}{--color:${t.color}}.page-${t.icon}{--tint:color-mix(in srgb,${t.color} 22%,white)}`).join('\n'));
write(root+'/mark.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#ff5728"/><path d="M11 16L21 48L32 26L43 48L53 16" stroke="#151513" stroke-width="7" fill="none"/></svg>');
const pages=[];
function page(slug,title,description,main,t,options={}) {
 const base=slug?'../'.repeat(slug.split('/').length):'',home=base+suffix;
 const scripts=options.scripts??(slug==='json-study'?[]:full&&!slug?['directory.js']:['workroom.js']);
 if(full&&t&&!t.category){
  ({title,description}=hub.checks[slug]);
  main=hub.extendTool(main,t,base,suffix);
 }
 const canonical=site+(slug?slug+'/':'');
 pages.push(canonical);
 const json={'@context':'https://schema.org','@type':options.type||(t?'WebApplication':slug?'TechArticle':'CollectionPage'),
    name:title,url:canonical,description,author,inLanguage:'en'};
 if(t) Object.assign(json,{applicationCategory:'UtilitiesApplication',operatingSystem:'Any',isAccessibleForFree:true,
     offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},browserRequirements:'JavaScript enabled'});
 else if(slug && json['@type']==='TechArticle') Object.assign(json,{headline:title,dateCreated:'2026-12-21'});
 else if(!slug)json.mainEntity={'@type':'ItemList',itemListElement:(full?hub.all:tools).map((item,i)=>({'@type':'ListItem',position:i+1,name:item.title,url:site+(item.path||item.id+'/')}))};
 const link=`<a href="${esc(source)}" rel="noreferrer">GitHub ↗</a>`;
 const html=`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src ${slug==='problems'?'https://api.github.com':"'none'"}; base-uri 'none'; form-action 'none'; object-src 'none'">
<title>${esc(title)} | Creative Dinesh</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}">
${onPages?'<meta property="og:image" content="'+site+'workroom.png"><meta name="twitter:card" content="summary_large_image">':''}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="${slug==='json-study'?'article':'website'}">
<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#f8f7f2">
<link rel="icon" href="${base}mark.svg"><link rel="stylesheet" href="${base}style.css">
${full?`<link rel="stylesheet" href="${base}hub.css">`:''}
${options.css?`<link rel="stylesheet" href="${base}${options.css}">`:''}
<script type="application/ld+json">${JSON.stringify(json).replaceAll('<','\\u003c')}</script>
${scripts.map(file=>`<script defer src="${base}${file}"></script>`).join('')}</head>
<body class="page-${t?.icon||'home'} ${t?.category?'group-'+t.category:''}"><a class="skip" href="#main">Skip to content</a><div class="wrap">
${full?hub.header(base,suffix,slug):`<header><a href="https://creativedinesh.com/" class="brand"><b>CD</b><span>creative<br>dinesh.</span></a>
<nav aria-label="Main">${slug?`<a href="${home}#directory">← All tools</a>`:`<a href="json-study/${suffix}">Research</a>`}${link}<a class="solid" href="https://creativedinesh.com/#contact">Let’s talk ↗</a></nav></header>`}
<main id="main">${!scripts.length?'':'<noscript>Enable JavaScript to use the interactive controls.</noscript>'}${main}</main>
${full?hub.footer(base,suffix,slug):`<footer><span>Workroom by <a href="https://creativedinesh.com/">Dinesh Babariya</a> · Dubai</span><a href="${base}json-study/${suffix}">Technical note</a>${fromArchive?`<a href="${base}source.zip" download>Download source</a>`:''}<a href="${esc(source)}/blob/main/CONTRIBUTING.md">Report a problem ↗</a></footer>`}
</div></body></html>\n`;
 mkdirSync(root+'/'+slug,{recursive:true});
 write(root+'/'+slug+'/index.html',onPages?html.replaceAll('https://creativedinesh.com/#contact','https://creativedinesh.com/'):html);
}
if(full)page('',hub.title,hub.description,hub.landing(suffix));
else page('','Workroom — 12 free browser tools','Check booking overlaps, fix subtitle drift, find duplicate SKUs, audit redirects and extract JSON. Twelve local tools with examples and downloads.',directory(suffix));
tools.forEach((t,i)=>page(t.id,'Free '+t.title,t.summary,toolPage(t,i,links[t.id],suffix),t));
const {detail,totals}=report();
const table=(header,rows)=>`<div class="tablebox" tabindex="0" role="region" aria-label="Comparison results"><table><thead><tr>${header.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
write(root+'/field-report.pdf',read('docs/field-report.pdf'));
if(full)write(root+'/workroom-fieldbook.pdf',read('docs/workroom-fieldbook.pdf'));
write(root+'/fixtures.json',JSON.stringify(detail,null,2)+'\n');
const article=`<article class="report"><span class="eyebrow">Technical note 01 &nbsp; / &nbsp; 21 Dec 2026</span>
<h1>${full?'Where does a JSON ID lose its last digit?':'When valid JSON changes your data<span>.</span>'}</h1>
<p>By <a href="https://creativedinesh.com/">Dinesh Babariya</a> · Workroom</p>
<p>A customer ID should survive a copy and paste. Pass <code>{"id":9007199254740993}</code> through JavaScript’s ordinary parse and serialise sequence and the result contains <code>9007199254740992</code>. The file is valid. The ID has changed.</p>
${full?hub.numberCheck(suffix):''}<h2>What did we test?</h2>
<p>Can a browser extract one intended object or array from a model reply without changing its tokens? This small engineering experiment uses ${detail.length} hand-written inputs. Half have a target and half should produce no output. They cover plain data, Markdown, extra prose, long numbers, malformed syntax and duplicate keys. No model or user data was sampled.</p>
<p>The first method parses the entire reply and serialises it again. The second strips a single outer Markdown fence first. Workroom slices from the first opening delimiter to the last closing one, requires standalone lines, validates syntax, rejects duplicate names and formats the original tokens.</p>
<h2>Results on the example set</h2>
${table(['Method','Exact','Changed','Missed','Withheld','Unexpected output'],totals)}
<p>Exact means the same tokens after removing whitespace outside strings. Changed counts valid outputs whose spelling differs, even when the numerical value is equivalent. Missed means an intended result was withheld. The last two columns count correct refusals and unwanted outputs among examples with no target.</p>
<h2>Where the extractor fails</h2>
<p>It misses inline data and replies with citations before or after the payload. It also returns an illustrative object on its own line even when the text says there is no actual result. A syntax check cannot distinguish that example from a genuine answer.</p>
<p>The first prototype accepted an inline reference such as “See [1] for more.” The standalone-line rule came from testing these same examples. This is a regression suite, not a held-out evaluation. Its counts cannot estimate performance on model traffic.</p>
<h2>Reproduce the comparison</h2>
<p><a href="../fixtures.json" download>Download the inputs, targets and outcomes</a> or <a href="../field-report.pdf">read the four-page field report</a>. From the Workroom source directory run <code>node tests/benchmark.mjs</code> with Node 20 or newer. The test uses only synthetic data. For real imports, validate the schema and represent identifiers as strings at the source.</p>
${table(['Case',...totals.map(t=>t[0])],detail.map(r=>[r.label,...r.outcomes]))}
<p>Reference · <a href="https://www.rfc-editor.org/rfc/rfc8259#section-6">RFC 8259 on number interoperability</a></p>
<p><a class="solid" href="../json-extract/${suffix}">Try the extractor →</a></p></article>`;
if(full)page('json-study','JSON precision in Node.js with 28 test cases','See when a long ID changes by one. Run two checks in Node.js and compare three extraction methods on 28 examples, including duplicate keys and Markdown.',article);
else page('json-study','When valid JSON changes your data','A reproducible comparison of three JSON extraction methods on 28 synthetic cases, with exact outputs, limitations and fixtures.',article);
if(full){
 hub.expand({page,root,suffix,web});
 const {film}=await import('./site/ferry.mjs');
 pages.push(film({root,stage,site,web,sample:tools.find(t=>t.id==='subtitle-sync').sectionExample,
   standalone:process.argv.includes('--exercise')}));
}
write(root+'/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map(p=>'<url><loc>'+p+'</loc></url>').join('\n')+'\n</urlset>\n');
console.log('Built '+pages.length+' pages in '+root);
