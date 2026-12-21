export function readCSV(input) {
  const text=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const rows=[];
  let field='', fields=[], quoting=false, closed=false, line=1, start=1, count=0;
  for (let i=0;i<=text.length;i++) {
    const c=text[i]??'\n';
    if (quoting) {
      if (c==='"') {
        if (text[i+1]==='"') {field+='"';i++;}
        else {quoting=false;closed=true;}
      } else {field+=c; if (c==='\n') line++;}
    } else if (c===',' || c==='\n') {
      if (++count>250000) throw Error('Split the file into fewer than 250,000 cells per run.');
      fields.push(field); field=''; closed=false;
      if (c==='\n') {
        if (fields.length>1 || fields[0].trim()) rows.push({line:start,fields});
        fields=[]; start=++line;
      }
    } else if (c==='"' && field==='' && !closed) quoting=true;
    else if (closed || c==='"') throw Error('Unexpected quote or character on CSV line '+line+'.');
    else field+=c;
  }
  if (quoting) throw Error('Unclosed quote starting on CSV line '+start+'.');
  if (rows.length<2) throw Error('Include a header row followed by at least one record, separated by commas.');
  const header=rows.shift().fields.map(x=>x.trim().toLowerCase());
  for (const r of rows) if (r.fields.length!==header.length)
    throw Error('Wrong number of columns at line '+r.line+'. Quote fields containing commas.');
  return {header,rows};
}
export function mapCSVColumns({csv,names}) {
  const keys=names.trim().split(/\r\n?|\n/).map(s=>s.trim());
  if(!keys.length||keys.length>100||keys.some(k=>!k||k.length>100||['__proto__','prototype','constructor'].includes(k)))
    throw Error('Use 1 to 100 short column names. Leave out blank lines and reserved object properties.');
  if(new Set(keys).size!==keys.length)throw Error('Column names must be unique. A repeated name would replace a value.');
  const header=keys.map(k=>'"'+k.replaceAll('"','""')+'"').join(',');
  let parsed;
  try{parsed=readCSV(header+'\n'+csv.replace(/^\uFEFF/,''));}
  catch(error){
    if(error.message.startsWith('Include a header'))throw Error('Include at least one data row.');
    throw Error(error.message.replace(/line (\d+)/,(_,n)=>'line '+Math.max(1,Number(n)-1)));
  }
  if(parsed.rows.length>20000)throw Error('Use 20,000 rows or fewer per batch.');
  if(keys.reduce((n,k)=>n+k.length,0)*parsed.rows.length>4000000)throw Error('Use fewer rows or shorter names to keep the export small.');
  const records=parsed.rows.map(r=>Object.fromEntries(keys.map((key,i)=>[key,r.fields[i]])));
  return {headline:records.length+(records.length===1?' record':' records')+' · '+keys.length+' columns',
    note:'The first record is included. Values remain strings, blank lines are skipped and line endings use LF.',
    text:JSON.stringify(records,null,2),filename:'named-records.json'};
}
export function toCSV(rows) {
  return rows.map(row=>row.map(value=>{
    const s=String(value);
    // Treat untrusted cells as text when opened in spreadsheet programs.
    const prefix=/^[\s\u0000-\u001f]*[=+@\-＝＋－＠]|^[\t\r\n]/u.test(s) ? "'" : "";
    return '"'+prefix+s.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n')+'\r\n';
}
export function inventory({csv, column=''}) {
  const {header,rows:items}=readCSV(csv);
  const names=column.trim()?[column.trim().toLowerCase()]:['sku','variant sku','variant_sku'];
  const choices=header.flatMap((name,i)=>names.includes(name)?[i]:[]);
  if (choices.length!==1) throw Error('Specify one unique SKU column by its exact header name.');
  const counts=new Map();
  const keys=items.map(({fields})=>{
    const raw=fields[choices[0]], key=raw.trim().normalize('NFC').toUpperCase();
    if (key.length>256) throw Error('A SKU exceeds 256 characters. Check the column.');
    counts.set(key,(counts.get(key)||0)+1);
    return {raw,key};
  });
  const rows=[], first=new Map();
  keys.forEach(({raw,key},i)=>{
    if (!first.has(key)) first.set(key,items[i].line);
    const issues=[];
    if (!key) issues.push('Blank');
    else if (counts.get(key)>1) issues.push('Collision');
    if (raw.trim()!==raw) issues.push('Edge spaces');
    if (issues.length) rows.push([items[i].line,raw,issues.join(' + '),key?first.get(key):'',key?counts.get(key):'']);
  });
  const groups=[...counts].filter(([key,n])=>key&&n>1).length;
  return {headline:groups+(groups===1?' collision group · ':' collision groups · ')+(counts.get('')||0)+' blank',
    note:items.length+' records checked. Matching ignores case and outside spaces. Check intentional blanks such as extra image rows. No records are removed.',
    rows,cols:['Line','Original SKU','Review','First line','Group size'],filename:'sku-review.csv'};
}

export function redirects({csv}) {
  const {header,rows:items}=readCSV(csv);
  if (header.length!==2 || !['from,to','source,target','old,new'].includes(header.join(',')))
    throw Error('Use the two headers from,to and one root-relative path pair per row.');
  const graph=new Map(), conflicts=new Set(), duplicate=new Set(), memo=new Map();
  for (const {fields:[a,b],line} of items) {
    for (const p of [a,b]) if (!/^\/(?!\/)[^\s\\?#\u0000-\u001f]*$/.test(p) || p.length>2048 || /(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(p))
      throw Error('Line '+line+' needs two paths starting with /, without spaces, dot segments, queries or fragments.');
    if (graph.has(a)) {
      if (graph.get(a)!==b) conflicts.add(a); else duplicate.add(a);
    } else graph.set(a,b);
  }
  // Resolve each edge once, even on long chains. Never suggest an end for an unsafe route.
  for (const origin of graph.keys()) {
    const path=[], seen=new Set();
    let at=origin;
    while (graph.has(at) && !memo.has(at) && !conflicts.has(at) && !seen.has(at)) {
      seen.add(at); path.push(at); at=graph.get(at);
    }
    if (conflicts.has(at)) memo.set(at,{error:'Conflict'});
    let result=memo.get(at) || (seen.has(at) ? {error:'Loop'} : {target:at,hops:0});
    for (let i=path.length-1;i>=0;i--) {
      result=result.error ? result : {target:result.target,hops:result.hops+1};
      memo.set(path[i],result);
    }
  }
  let blocked=0,chains=0;
  const rows=items.map(({fields:[a,b],line})=>{
    const {error,hops,target}=memo.get(a);
    if (error) blocked++;
    if (hops>1) chains++;
    const status=error || (hops>1?'Chain':'Direct');
    return [line,a,b,status+(duplicate.has(a)?' + duplicate':''),hops??'',target??''];
  });
  return {headline:blocked+' blocked rows · '+chains+(chains===1?' chain':' chains'),note:'Exact path comparison, including case and trailing slashes. A loop or conflict can occur further down a route. Check suggested targets on staging before applying.',
    cols:['Line','From','To','Route','Hops','Suggested end'],rows,filename:'redirect-review.csv'};
}
