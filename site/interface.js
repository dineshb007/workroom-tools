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
  function display({headline,note,rows,cols,text,filename}) {
    const csv=cols?toCSV([cols,...rows]):null;
    const value=text??csv;
    if (rows?.length) {
      const grid=document.createElement('table');
      const group=grid.createTHead().insertRow();
      for (const label of cols) group.append(element('th',label));
      const body=grid.createTBody();
      for (const cells of rows.slice(0,100)) {
        const row=body.insertRow();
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
    if (text && csv) action('Save CSV',()=>save(csv,filename.replace(/\.[^.]+$/,'.csv')));
    action('Copy',async()=>{
      try {await navigator.clipboard.writeText(value);feedback.textContent='Copied to clipboard.';}
      catch {raw.hidden=false;raw.focus();raw.select();feedback.textContent='Text selected. Press ⌘C or Ctrl+C.';}
    });
    if (config.id==='shift-handover' || config.id==='scope-change') action('Print',()=>window.print());
    output.hidden=false;empty.hidden=true;
    pick('#headline').focus({preventScroll:true});
    if (matchMedia('(max-width: 850px)').matches || output.getBoundingClientRect().top<0) output.scrollIntoView({block:'start'});
  }
  function run(sample=false) {
    invalidate();
    if (!form.reportValidity()) return;
    try {
      display(compute(readInputs()));
      status.textContent=sample?'Sample loaded. Edit any field to try your own data.':'Done. Your results are ready.';
    } catch(err) {status.textContent=err.message;status.focus();}
  }
  form.onsubmit=e=>{e.preventDefault();run();};
  for (const button of all('[data-example]')) button.onclick=()=>{setValues(config.sample);run(true);};
  pick('#clear').onclick=()=>{setValues();pick('textarea,input:not([type=file]),select',form).focus();};
  setValues();
}
