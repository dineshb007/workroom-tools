const pick=(s,root=document)=>root.querySelector(s);
const all=(s,root=document)=>[...root.querySelectorAll(s)];
const element=(type,value)=>{const node=document.createElement(type);node.textContent=value;return node;};
const directory=pick('#directory');
if (directory) {
  const filters=all('[data-filter]'), search=pick('#search');
  function filter() {
    const selected=pick('[aria-pressed=true]').dataset.filter;
    const query=search.value.toLowerCase().trim();
    let count=0;
    for (const card of all('[data-group]')) {
      const match=(!selected || selected===card.dataset.group) && card.textContent.toLowerCase().includes(query);
      card.hidden=!match;
      if (match) count++;
    }
    pick('#count').textContent=count+' '+(count===1?'tool':'tools');
    pick('#empty').hidden=count>0;
  }
  for (const f of filters) f.addEventListener('click',()=>{
    for (const other of filters) other.setAttribute('aria-pressed',String(other===f));
    filter();
  });
  search.addEventListener('input',filter);
  pick('#reset').onclick=()=>{search.value='';filters[0].click();search.focus();};
  filter();
}

const form=pick('#inputs');
if (form) {
  const config=tools.find(t=>t.id===form.dataset.tool);
  const compute={booking,subtitles,inventory,redirects,extractJSON,handover,meeting,printSize,campaigns,scope,locateCSV,mapCSVColumns}[config.run];
  const status=pick('#status'), empty=pick('#before'), output=pick('#after'), actions=pick('#actions');
  const feedback=pick('#feedback'), table=pick('#table'), raw=pick('#result');
  const limit=2*1024*1024;
  const zones=pick('#zones');
  if (zones) {
    for (const name of new Set(['UTC','Asia/Dubai','Europe/London','America/New_York','America/Toronto',...(Intl.supportedValuesOf?.('timeZone')||[])])) {
      zones.append(new Option(name,name));
    }
  }
  function invalidate() {
    output.querySelector('.cue-plot')?.remove();
    status.textContent='';feedback.textContent='';
    output.hidden=true;empty.hidden=false;table.replaceChildren();raw.value='';actions.replaceChildren();
    pick('#sheet').textContent='';
  }
  function inputField(field,value,container) {
    const node=pick('[name="'+field.name+'"]',container);
    node.token=(node.token||0)+1;
    node.value=value??field.value??field.options?.[0]??'';
  }
  function addRow(field,value,focus=false) {
    const group=pick('#'+field.name), list=pick('.repeat',group);
    const row=pick('template',group).content.firstElementChild.cloneNode(true);
    for (const child of field.fields) inputField(child,value?.[child.name],row);
    list.append(row);
    const add=pick('.add',group);
    function refresh() {
      const rows=all('.entry',list);
      rows.forEach((item,i)=>{
        const title=field.label+' '+(i+1);
        pick('legend',item).textContent=title;
        const del=pick('.remove',item);
        del.setAttribute('aria-label','Remove '+title);
        del.disabled=rows.length<=field.min;
      });
      add.disabled=rows.length>=field.max;
    }
    pick('.remove',row).onclick=()=>{
      row.remove();refresh();invalidate();add.focus();
    };
    refresh();
    if (focus) pick('input,select',row).focus();
  }
  function setValues(data={}) {
    invalidate();
    for (const field of config.fields) {
      if (field.fields) {
        const group=pick('#'+field.name);
        pick('.repeat',group).replaceChildren();
        pick('.add',group).onclick=()=>{invalidate();addRow(field,{},true);};
        for (const item of data[field.name]??Array.from({length:field.min},()=>({}))) addRow(field,item);
      } else inputField(field,data[field.name],form);
    }
    for (const file of all('input[type=file]')) file.value='';
  }
  function readInputs() {
    const get=(fields,root)=>Object.fromEntries(fields.map(f=>{
      if (f.fields) return [f.name,all('#'+f.name+' .entry').map(row=>get(f.fields,row))];
      const value=pick('[name="'+f.name+'"]',root).value;
      if (value.length>limit) throw Error('Use up to 2 million characters in each input.');
      return [f.name,value];
    }));
    return get(config.fields,form);
  }

  form.oninput=e=>{if(e.target.type!=='file'){e.target.token=(e.target.token||0)+1;invalidate();}};
  for (const file of all('input[type=file]')) {
    file.onchange=async()=>{
      const selected=file.files[0];
      if (!selected) return;
      invalidate();
      const area=pick('#'+file.dataset.for);
      const token=(area.token||0)+1;
      area.token=token;area.value='';
      file.value='';
      try {
        if (selected.size>limit) throw Error('Choose a UTF-8 file of 2 MiB or less.');
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer());
        if (text.includes('\u0000')) throw Error('That file does not look like plain text.');
        if (area.token===token) {
          area.value=text;
          invalidate();
          status.textContent='Loaded '+selected.name+'. Check the input and run the tool.';
        }
      } catch (err) {
        if (area.token===token) status.textContent=err instanceof TypeError?'Choose a plain UTF-8 text file.':err.message;
      }
    };
  }
  function action(title,handler,primary=false) {
    const button=element('button',title);button.type='button';button.onclick=handler;
    button.className=primary?'solid':'outline';actions.append(button);
  }
  function save(text,name) {
    const ext=name.split('.').pop();
    const mime=({csv:'text/csv',json:'application/json'})[ext]||'text/plain';
    const href=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
    const link=document.createElement('a');
    link.href=href;link.download=name;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
    feedback.textContent='Download requested · '+name;
  }
  function drawOverlap([left,right]) {
    const start=right.start,end=Math.min(left.end,right.end),duration=end-start;
    const from=Math.max(0,start-duration),until=end+duration;
    const x=t=>Math.max(0,Math.min(420,420*(t-from)/(until-from)));
    const figure=document.createElement('figure');figure.className='cue-plot';
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 420 86');svg.setAttribute('aria-hidden','true');
    function bar(a,b,y,height,fill){
      const rect=document.createElementNS(svg.namespaceURI,'rect');
      for(const [k,v] of Object.entries({x:x(a),y,width:x(b)-x(a),height,fill}))rect.setAttribute(k,v);
      svg.append(rect);
    }
    bar(from,until,9,28,'#f1f0eb');bar(from,until,49,28,'#f1f0eb');
    bar(left.start,left.end,9,28,'#151513');bar(right.start,right.end,49,28,'#151513');
    bar(start,end,0,86,'#ffdfcc');
    bar(start,end,9,28,'#ff5728');bar(start,end,49,28,'#ff5728');
    figure.append(element('figcaption','Cues '+left.number+' and '+right.number+' · '+duration+' ms together'),svg,
      element('small','Zoomed in · '+(until-from)+' ms window. Shared time in orange, from '+stamp(start)+' to '+stamp(end)+'.'));
    table.before(figure);
  }
  function drawStays(stays) {
    const from=Math.min(...stays.map(s=>s.start)),until=Math.max(...stays.map(s=>s.end));
    const figure=document.createElement('figure');figure.className='cue-plot stay-plot';
    figure.append(element('figcaption','One calendar ID, two date ranges'));
    for (const [index,stay] of stays.entries()) {
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 '+(until-from)+' 1');
      svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
      const bar=document.createElementNS(svg.namespaceURI,'rect');
      bar.setAttribute('x',stay.start-from);bar.setAttribute('width',stay.end-stay.start);
      bar.setAttribute('height',1);bar.setAttribute('fill',index?'#df470b':'#151513');
      svg.append(bar);
      figure.append(element('small',stay.label),svg);
    }
    table.before(figure);
  }
  function drawCancellation({activeFile,start,end,revisions},row) {
    const panel=element('figure','');
    panel.className='cue-plot check-cancellation';
    const date=iso=>new Date(iso+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
    panel.append(element('figcaption','Active stay · '+date(start)+' to '+date(end)));
    for(const [i,file] of ['A','B'].entries()){
      const block=element('div','');
      const active=file===activeFile;
      block.className=active?'active-stay':'cancelled-stay';
      const revision=revisions[i]===null?'':' · revision '+revisions[i];
      block.append(element('small',row[i+1]+revision),element('strong',active?'Active':'Cancelled'));
      panel.append(block);
    }
    table.before(panel);
  }
  function display({headline,note,rows,cols,text,filename,first,overlaps,comparison,cancellationCount=0,firstCancellation},focus=true) {
    const csv=cols?toCSV([cols,...rows]):null;
    const value=text??csv;
    if(first||overlaps?.first)drawOverlap(first||overlaps.first);
    if(comparison)drawStays(comparison);
    if (firstCancellation && rows.length===1) {
      drawCancellation(firstCancellation,rows[0]);
    } else if (rows?.length) {
      const grid=document.createElement('table');
      // Keep the CSV's date columns separate. Give the warning room on screen.
      if(config.id==='booking-overlap' && cols.length===7){
        grid.className='stay-check';
        cols=['Stays','Shared nights','Calendar check'];
        rows=rows.map(([kind,a,b,from,to,nights,warning])=>[a+' + '+b,
          kind==='Cancellation check'?'0 · Check status':nights+' · '+kind+(from?'\n'+(from===to?from:from+' to '+to):''),warning||'No matching ID']);
      }
      const group=grid.createTHead().insertRow();
      for (const label of cols) group.append(element('th',label));
      const body=grid.createTBody();
      for (const cells of rows.slice(0,100)) {
        const row=body.insertRow();
        if (body.rows.length<=cancellationCount) row.className='check-cancellation';
        cells.forEach((value,i)=>{const cell=row.insertCell();cell.dataset.label=cols[i];cell.textContent=String(value);});
      }
      table.append(grid);
      if (rows.length>100) table.append(element('p','First 100 rows shown. Download all '+rows.length+' rows below.'));
    }
    pick('#headline').textContent=headline;
    pick('#note').textContent=note;
    raw.hidden=!text || filename.endsWith('.srt');
    raw.value=value;
    pick('#sheet').textContent=text??'';
    action('Download '+filename.split('.').pop().toUpperCase(),()=>save(value,filename),true);
    if(overlaps?.total)action('Overlap CSV',()=>save(toCSV([overlaps.cols,...overlaps.rows]),'subtitle-overlaps.csv'));
    if (text && csv) action(overlaps?.total?'All timings CSV':'Save CSV',()=>save(csv,filename.replace(/\.[^.]+$/,'.csv')));
    action('Copy',async()=>{
      try {await navigator.clipboard.writeText(value);feedback.textContent='Copied to clipboard.';}
      catch {raw.hidden=false;raw.focus();raw.select();feedback.textContent='Text selected. Press ⌘C or Ctrl+C.';}
    });
    if (config.id==='shift-handover' || config.id==='scope-change') action('Print',()=>window.print());
    output.hidden=false;empty.hidden=true;
    if(!focus)return;
    pick('#headline').focus({preventScroll:true});
    if (matchMedia('(max-width: 850px)').matches || output.getBoundingClientRect().top<0) output.scrollIntoView({block:'start'});
  }
  function run(sample=false,reviewOnly=false,focus=true) {
    invalidate();
    if (!(reviewOnly?pick('[name=srt]',form):form).reportValidity()) return;
    try {
      const inputs=readInputs();
      if(reviewOnly)inputs.reviewOnly=true;
      display(compute(inputs),focus);
      status.textContent=sample?'Sample loaded. Edit any field to try your own data.':'Done. Your results are ready.';
    } catch(err) {status.textContent=err.message;status.focus();}
  }
  form.onsubmit=e=>{e.preventDefault();run();};
  setValues();
  const practice=pick('#try-check');
  if(practice){
    practice.hidden=false;
    const copy = pick('#copy-command');
    const code = pick('#check-command');
    const commandStatus = pick('#command-status');
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        copy.textContent = 'Copied';
        commandStatus.textContent = 'Command copied.';
      } catch {
        window.getSelection().selectAllChildren(code);
        copy.textContent = 'Select Copy on your device';
        commandStatus.textContent = 'Command selected. Choose Copy on your device.';
      }
    });
    copy.addEventListener('blur', () => { copy.textContent = 'Copy command'; });
    // The URL selects the built-in case. Values never come from the query string.
    if(new URLSearchParams(location.search).get('example')==='check'){
      setValues(JSON.parse(practice.dataset.case));
      run(true,false,false);
    }
  }
  if(config.id==='booking-overlap'){
    for (const name of ['moved','cancelled']) {
      const example=focus=>{setValues(config[name+'Example']);run(true,false,focus);};
      const button=pick('#try-'+name);
      if (button) button.onclick=()=>example(true);
      if(new URLSearchParams(location.search).get('example')===name)example(false);
    }
  }
  if(config.id==='subtitle-sync'){
    pick('#check-overlaps').onclick=()=>run(false,true);
    const example=focus=>{
      setValues(config.reviewExample);
      run(true,true,focus);
    };
    pick('#try-overlaps').onclick=()=>example(true);
    if(new URLSearchParams(location.search).get('example')==='overlap')example(false);
  }
  for (const button of all('[data-example]')) button.onclick=()=>{setValues(config.sample);run(true);};
  pick('#clear').onclick=()=>{setValues();pick('textarea,input:not([type=file]),select',form).focus();};
}
