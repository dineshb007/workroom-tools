const round3=value=>Math.round(value*1000)/1000;
function list(input){
 const rows=input.split(/\r\n?|\n/).map(s=>s.trim()).filter(Boolean);
 if (!rows.length || rows.length>500) throw Error('Use 1 to 500 non-empty lines.');
 return rows;
}
function paths(input){
 const links=list(input);
 if(links.some(s=>!/^\/(?!\/)[^\s?#\\]*$/.test(s)))throw Error('Use one path per line starting with /. Leave out hosts, queries and fragments.');
 return new Set(links);
}
export default [
{
 id:'context-budget',title:'Will the prompt fit?',
 summary:'Reserve room for the answer and check how much of your model’s context is left.',
 prompt:'My limit is 8192 tokens. The chat uses 2800 and my file uses 3300. Can I reserve 1500 for a reply and 600 for other instructions?',
 fields:[['limit','Context limit in tokens','int',8192,1,1e9],['chat','Prompt and earlier messages','int',2800,0,1e9],['files','Files and tool results','int',3300,0,1e9],['out','Reply allowance','int',1500,0,1e9],['extra','Other instructions and buffer','int',600,0,1e9]],
 steps:['Get the limit for the model and settings you use. Copy counts from its own tokenizer or usage report.','Add the chat, file contents, reply allowance and other instructions. Subtract that sum from the context limit.','If there is a shortfall, leave out unrelated attachments first. Keep the actual question and any decision you need the model to respect.'],
 limit:'These are your estimates. Model-specific overhead, tools, reasoning and separate output limits can change what fits.',
 example:['Tokens to remove','8'],
 run({limit,chat,files,out,extra}){
  const total=chat+files+out+extra;
  return {Decision:total>limit?'Shorten the input':'Within the stated budget','Planned tokens':total,'Tokens to remove':Math.max(0,total-limit),'Tokens spare':Math.max(0,limit-total)};
 }
},
{
 id:'model-weight-size',title:'How big are the weights?',
 summary:'Compare approximate storage for a model at two different bit depths before you download it.',
 prompt:'Compare the raw weight size of an 8 billion parameter model at 16 bits and 4 bits.',
 fields:[['count','Total parameters in billions','number',8,0.001,10000],['one','First bits per weight','number',16,1,64],['two','Second bits per weight','number',4,1,64]],
 steps:['Find the total parameter count. For a mixture of experts, use all stored weights, including inactive experts.','Multiply billions of weights by the number of bits, then divide by eight for decimal GB.','Compare the two amounts with the listed download sizes. Allow extra memory for the chat and app.'],
 limit:'An idealised storage estimate. Mixed precision, scales, metadata, activations and the attention cache affect the real footprint. This cannot guarantee a model will fit.',
 example:['Second size in GB','4'],
 run({count,one,two}){
  const a=count*one/8,b=count*two/8;
  const fmt=n=>Number(n.toFixed(6));
  return {'First size in GB':fmt(a),'Second size in GB':fmt(b),'Second minus first in GB':fmt(b-a),'Second size in GiB':fmt(b*1e9/2**30)};
 }
},
{
 id:'model-answer-check',title:'Check two model runs',
 summary:'Spot answers that flipped between two runs, including cases where both runs agreed and both were wrong.',
 prompt:'Compare two sets of route labels with the expected hotel team. Which cases changed and which ones stayed wrong?',
 fields:[['items','One row per case. Use expected | first | second','textarea','Desk | Desk | Cleaning\nPorter | Porter | Porter\nDesk | Porter | Porter\nCleaning | Desk | Cleaning']],
 steps:['Use the same requests in the same order in both runs. Put the expected label first on each line.','Split each row at the bars. Compare the first and second labels with the expected one, then with each other.','Revisit the changed rows and any stable mistakes. Check the labels before blaming the model.'],
 limit:'Labels are case-sensitive. Blank lines are skipped. Rows are counted from one among non-empty lines. This checks a sample you chose.',
 example:['Changed rows','1, 4'],
 run({items}){
  const rows=list(items).map(s=>s.split('|').map(t=>t.trim()));
  if(rows.some(a=>a.length!==3||a.some(v=>!v)))throw Error('Each line needs three non-empty labels separated by |.');
  const indices=test=>rows.flatMap((a,i)=>test(...a)?[i+1]:[]);
  const score=(n)=>rows.filter(a=>a[n]===a[0]).length+' of '+rows.length;
  return {'First correct':score(1),'Second correct':score(2),'Changed rows':indices((e,a,b)=>a!==b).join(', ')||'None','Agreed but wrong':indices((e,a,b)=>a===b&&a!==e).join(', ')||'None'};
 }
},
{
 id:'inference-speed',title:'Local model speed check',
 summary:'Turn Ollama’s raw generation timings into reading speed, reply speed and time spent elsewhere.',
 prompt:'My run read 240 tokens in 0.4 seconds and wrote 80 in 2 seconds. The full call took 3.2 seconds. How fast was it?',
 fields:[['read','Prompt tokens evaluated','int',240,1,1e9],['readNs','Prompt time in nanoseconds','int',400000000,1,9e15],['written','Output tokens generated','int',80,1,1e9],['writeNs','Generation time in nanoseconds','int',2000000000,1,9e15],['total','Total time in nanoseconds','int',3200000000,1,9e15]],
 steps:['Use the final response from one Ollama call. Copy prompt_eval_count, prompt_eval_duration, eval_count, eval_duration and total_duration in that order.','Convert nanoseconds to seconds by dividing by one billion. Divide each token count by its time.','Keep model, device and context settings fixed between comparisons. Separate the first load from a warm run.'],
 limit:'The remainder can include model loading and overhead. It is not a measurement of time to first token.',
 example:['Reply tokens per second','40'],
 run({read,readNs,written,writeNs,total}){
  if(total<writeNs||total-writeNs<readNs)throw Error('The two stages exceed the total. Check the units and use one run.');
  return {'Reply tokens per second':round3(written*1e9/writeNs),'Prompt tokens per second':round3(read*1e9/readNs),'Other time in seconds':round3((total-readNs-writeNs)/1e9),'Total seconds':round3(total/1e9)};
 }
},
{
 id:'compare-site-paths',title:'What pages went missing?',
 summary:'Compare old and new page lists. Find removed and added paths before a website switch.',
 prompt:'The old list had /, /spa/ and /en/menu/. The new one has /, /wellness/ and /en/menu/. What changed?',
 fields:[['old','Old paths, one per line','textarea','/\n/spa/\n/en/menu/'],['next','New paths, one per line','textarea','/\n/wellness/\n/en/menu/']],
 steps:['Take two exports for the same site. Keep the path starting with / and remove each host, query and fragment.','Treat each list as a set. Keep letter case and trailing slashes, then find the paths present on just one side.','For each missing address, find its replacement or record why it should disappear. Check an actual link before launch.'],
 limit:'Intentional removals are possible. Matching paths do not prove that pages load or that their content is the same.',
 example:['Missing','/spa/'],
 run({old,next}){
  const a=paths(old),b=paths(next), diff=(s,t)=>[...s].filter(path=>!t.has(path));
  const gone=diff(a,b),added=diff(b,a);
  return {'Missing':gone.join('\n')||'None','Added':added.join('\n')||'None','Unchanged paths':a.size-gone.length,'Repeated lines ignored':list(old).length+list(next).length-a.size-b.size};
 }
},
{
 id:'clean-share-link',title:'Clean a link before sharing',
 summary:'Remove common advertising tags without rebuilding the other query parameters or dropping a section link.',
 prompt:'Remove tracking from https://example.org/shop?lang=en&utm_campaign=winter&size=1%2B1#gift and keep the product choices.',
 fields:[['link','Full web address','text','https://example.org/shop?lang=en&utm_campaign=winter&size=1%2B1#gift']],
 steps:['Start with an ordinary public HTTP or HTTPS link. Leave out private account links.','Separate the fragment and split query pairs at each ampersand. Drop utm_ tags, gclid, fbclid, msclkid and ttclid. Keep the other pairs in order.','Compare the new address with the original, then open it yourself to check options and language.'],
 limit:'Never use this on signed links or private tokens. Other identifying parameters may remain. The tool makes no web request.',
 example:['Tags removed','1'],
 run({link}){
  let url;
  try{url=new URL(link)}catch{throw Error('Enter a full address such as https://example.org/page.')}
  if(!/^https?:\/\/[^/\s]/i.test(link)||url.username||url.password||/[\s\\]/.test(link))throw Error('Use a public web address without spaces or account details.');
  const n=link.indexOf('#'),body=n<0?link:link.slice(0,n), fragment=n<0?'':link.slice(n), q=body.indexOf('?');
  const parts=q<0?[]:body.slice(q+1).split('&'),names=[];
  const kept=parts.filter(part=>{
   let key;
   try{key=decodeURIComponent(part.split('=')[0]);}catch{throw Error('Check the encoding of the parameter names.')}
   if(/^(?:utm_|(?:gclid|fbclid|msclkid|ttclid)$)/i.test(key)){names.push(key);return false}
   return true;
  });
  return {'Clean link':names.length?body.slice(0,q)+(kept.length?'?'+kept.join('&'):'')+fragment:link,'Tags removed':names.length,'Names removed':names.join(', ')||'None'};
 }
},
{
 id:'page-slugs',title:'Make unique page slugs',
 summary:'Turn a list of titles into URL endings and flag names that would use the same address.',
 prompt:'Turn Café Menu, Cafe Menu and Spa & Pool into three unique slugs. Tell me what collided.',
 fields:[['titles','Titles, one per line','textarea','Café Menu\nCafe Menu\nSpa & Pool']],
 steps:['Put one proposed page title on each line, in the order you want them assigned.','Remove accent marks from Latin letters, use lower case and join words with a single hyphen. Add a number when a slug is already taken.','Compare the proposed endings with existing pages and reserved routes before publishing.'],
 limit:'Keeps non-Latin letters. It only checks names in this batch. Changing a live address can require a redirect.',
 example:['Adjusted duplicates','1'],
 run({titles}){
  const used=new Set(); let count=0;
  const output=list(titles).map((title,i)=>{
   const base=title.normalize('NFC').toLowerCase().replace(/\p{Script=Latin}/gu,c=>c.normalize('NFD').replace(/\p{M}/gu,''))
     .replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'');
   if(!/[\p{L}\p{N}]/u.test(base))throw Error('Include a letter or number in title '+(i+1)+'.');
   let slug=base,j=2;
   while(used.has(slug))slug=base+'-'+j++;
   if(slug!==base)count++; used.add(slug);return slug;
  });
  return {'Proposed slugs':output.join('\n'),'Adjusted duplicates':count,'Page count':output.length};
 }
},
{
 id:'heading-order',title:'Check a heading outline',
 summary:'Find skipped heading levels and unexpected top-level headings in a pasted web page outline.',
 prompt:'My headings are H1 Menu, H3 Breakfast, H2 Dinner. Which transition needs a check?',
 fields:[['outline','One heading per line, starting with H1 to H6','textarea','H1 Menu\nH3 Breakfast\nH2 Dinner']],
 steps:['Copy the heading list in reading order. Include its HTML level at the start of each line.','Compare each level with the previous one. A move from H2 down to H4 skips a level. Moving from H4 back up to H2 can close a section normally.','Use the page structure to decide whether to add a missing heading or change a level. Keep visual sizing in CSS.'],
 limit:'Multiple H1s and level changes need context. This is a prompt to review the outline, not an accessibility certification.',
 example:['Level jumps','1'],
 run({outline}){
  const rows=list(outline); let last=0,h1=0,jumps=0;const issues=[];
  rows.forEach((r,i)=>{
   const m=r.match(/^h([1-6])\s+\S/i);
   if(!m)throw Error('Start heading '+(i+1)+' with H1 to H6 followed by its text.');
   const next=Number(m[1]);if(next===1)h1++;
   if(!last&&next!==1)issues.push('First heading uses H'+next+'.');
   if(last&&next>last+1){jumps++;issues.push('Heading '+(i+1)+' goes from H'+last+' to H'+next+'.')}
   last=next;
  });
  if(h1!==1)issues.push('Found '+h1+' main headings. Check the page title.');
  return {'Review':issues.join('\n')||'No obvious gaps','Level jumps':jumps,'Main headings':h1,'Headings checked':rows.length};
 }
},
{
 id:'sheet-to-json',title:'Spreadsheet to JSON',
 summary:'Turn a small tab-separated table into JSON while keeping codes such as 0017 as text.',
 prompt:'I copied a simple product table with codes 0017 and 0002. Turn it into JSON without changing either code.',
 fields:[['sheet','Paste a tab-separated table with column names','textarea','code\titem\n0017\tLamp\n0002\tDesk']],
 steps:['Copy a rectangular table with unique column names. Paste it as plain text with a tab between cells.','Use the first row for the keys. Every cell stays a string, including dates, numbers and identifiers.','Check the row count and a leading zero. Convert a field to a number later only if the receiving system needs one.'],
 limit:'For simple cell values only. Blank rows, repeated headers, embedded tabs and multiline or quoted spreadsheet fields need a proper spreadsheet export.',
 example:['Records','2'],
 run({sheet}){
  const [first,...rows]=sheet.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
  const names=first.split('\t').map(s=>s.trim());
  if(names.length<2||names.length>80||names.some(n=>!n)||new Set(names).size!==names.length)throw Error('Use between 2 and 80 unique column names, separated by tabs.');
  if(!rows.length||rows.length>500)throw Error('Include 1 to 500 data rows.');
  if(/(?:^|[\t\r\n])"/.test(sheet))throw Error('This tool needs plain, unquoted cell values.');
  const entries=rows.map((line,i)=>{
   const cells=line.split('\t');
   if(cells.length!==names.length||!line.trim())throw Error('Check the number of cells on row '+(i+2)+'.');
   return Object.fromEntries(names.map((name,j)=>[name,cells[j]]));
  });
  return {'JSON':JSON.stringify(entries,null,2),'Records':entries.length,'Columns':names.length};
 }
},
{
 id:'responsive-images',title:'Plan responsive image exports',
 summary:'Prepare a list of image widths and a srcset value without asking for files larger than the original.',
 prompt:'My hero is 1800 pixels wide. Suggest files for 360, 720 and 1100 CSS pixels at 1× and 2×.',
 fields:[['width','Original width in pixels','int',1800,1,100000],['sizes','Displayed widths in CSS pixels, separated by commas','text','360, 720, 1100'],['stem','File name without extension','text','hotel-terrace'],['format','File format','select','webp',['webp','avif','jpg','png']]],
 steps:['Measure the displayed image width at your key layouts. Use CSS pixels, excluding page margins.','Multiply each width by one and two, cap at the original width and combine duplicates.','Create the actual files at those widths. Add a sizes attribute that matches the layout and test the chosen file in the browser.'],
 limit:'This prepares names for a single crop. It does not create or inspect images. Browser selection can depend on device settings.',
 example:['Exports','5'],
 run({width,sizes,stem,format}){
  if(!/^[a-z0-9_-]{1,80}$/i.test(stem))throw Error('Use a short file stem with letters, numbers, hyphens or underscores.');
  const values=sizes.split(',').map(s=>s.trim());
  if(values.length>20||values.some(s=>!/^[1-9]\d{0,4}$/.test(s)))throw Error('Use 1 to 20 positive whole widths up to 99999, separated by commas.');
  const wants=values.flatMap(s=>[Number(s),2*Number(s)]);
  const widths=[...new Set(wants.map(n=>Math.min(width,n)))].sort((a,b)=>a-b);
  return {'Widths in pixels':widths.join(', '),'Exports':widths.length,'srcset':widths.map(n=>stem+'-'+n+'.'+format+' '+n+'w').join(',\n'),'Largest request':Math.max(...wants)>width?'Capped at original size':'Fits the original'};
 }
}
];
