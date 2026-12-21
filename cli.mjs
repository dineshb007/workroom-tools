#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {tools} from './site/catalog.mjs';
import {booking} from './lib/calendar.mjs';
import {subtitles} from './lib/subtitles.mjs';
import {redirects,inventory,toCSV,mapCSVColumns} from './lib/tables.mjs';
import {locateCSV} from './lib/locations.mjs';
import {extractJSON} from './lib/json.mjs';
import {meeting} from './lib/meeting.mjs';
import {handover,campaigns,scope,printSize} from './lib/studio.mjs';
const methods={booking,subtitles,redirects,inventory,extractJSON,meeting,handover,campaigns,scope,printSize,locateCSV,mapCSVColumns};
const [id,...args]=process.argv.slice(2);
let selected=tools.find(t=>t.id===id);
let detail;
if(!selected) {
  const {small}=await import('./library/catalogue.mjs');
  const {sample,evaluate}=await import('./library/core.mjs');
  const match=small.find(t=>t.id===id);
  if(match){
    selected={...match,sample:sample(match)};
    detail=input=>evaluate(match,input);
  }else if(!id||id==='--help') tools.push(...small);
}
function read(from,preserveBOM=false) {
  const data=readFileSync(from);
  if (data.length>4*1024*1024) throw Error('Use inputs of 4 MiB or less.');
  const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:preserveBOM}).decode(data);
  if (text.includes('\u0000')) throw Error('Provide a UTF-8 text file.');
  return text;
}
function params() {
  if (args.length===1 && args[0]==='--sample') return selected.sample;
  if (args.length===1 && args[0]==='--stdin') {
    const obj=JSON.parse(read(0));
    if (!obj || typeof obj!=='object' || Array.isArray(obj)) throw Error('Use one parameter object.');
    return obj;
  }
  if (id==='booking-overlap' && args.length===2) return {first:read(args[0]),second:read(args[1])};
  if (id==='csv-locator' && args.length===1) return {csv:read(args[0])};
  if (id==='headerless-csv' && args.length===2) return {csv:read(args[0]),names:read(args[1])};
  if (id==='subtitle-sync' && args[0]==='--check' && args.length===2)
    return {srt:read(args[1]),reviewOnly:true};
  if (id==='subtitle-sync' && args[0]==='--section'){
    const [,file,first,last,shift]=args;
    if(args.length!==5 || !/^\d+$/.test(first) || !(last==='end' || /^\d+$/.test(last)) || !/^[+-]?\d+$/.test(shift))
      throw Error('Use --section input.srt first last|end signed_milliseconds.');
    const range={first:Number(first),offsetMs:Number(shift)};
    if(last!=='end')range.last=Number(last);
    return {srt:read(file,true),range};
  }
  if (id==='subtitle-sync' && [3,5].includes(args.length)) {
    const [file,from1,to1,from2,to2]=args;
    return {srt:read(file),from1,to1,from2,to2};
  }
  if (['redirect-map','sku-audit'].includes(id) && (args.length===1 || (args.length===2 && id==='sku-audit')))
    return {csv:read(args[0]),column:args[1]};
  if (id==='json-extract' && args.length===1) return {response:read(args[0]==='-'?0:args[0])};
  throw Error('Run with --help for argument formats.');
}
if (!id || id==='--help') {
  console.log('Workroom · process local files\n'+tools.map(t=>'  '+t.id.padEnd(20)+t.title).join('\n')+
    '\n\nnode cli.mjs TOOL --sample | --input-example | --stdin\n'+
    'node cli.mjs booking-overlap first.ics second.ics\n'+
    'node cli.mjs csv-locator file.csv\nnode cli.mjs headerless-csv file.csv names.txt\n'+
    'node cli.mjs subtitle-sync input.srt old1 new1 [old2 new2]\n'+
    'node cli.mjs subtitle-sync --check input.srt  (overlap CSV only)\n'+
    'node cli.mjs subtitle-sync --section input.srt 3 4 2000  (move cues 3 and 4 two seconds later)\n'+
    'node cli.mjs subtitle-sync --section input.srt 3 end -750  (move from cue 3 onwards 750 ms earlier)\n'+
    'node cli.mjs sku-audit products.csv [header]\n'+
    'node cli.mjs redirect-map paths.csv\n'+
    'node cli.mjs json-extract reply.txt  (or - for standard input)');
} else {
  try {
    if (!selected) throw Error('Unknown tool. See --help.');
    if (args.length===1 && args[0]==='--input-example') {
      process.stdout.write(JSON.stringify(selected.sample,null,2)+'\n');
    } else if(detail){
      process.stdout.write(JSON.stringify(detail(params()),null,2)+'\n');
    } else {
      const result=methods[selected.run](params());
      const data=result.text??toCSV([result.cols,...result.rows]);
      process.stdout.write(result.selection || data.endsWith('\n')?data:data+'\n');
      process.stderr.write(result.headline+'\n');
      if(result.cancellationCount || result.overlaps?.total || id==='subtitle-sync' && !result.text)
        process.stderr.write(result.note+'\n');
    }
  } catch(err) {
    const msg=err instanceof SyntaxError || err instanceof TypeError?'Invalid parameters or encoding. Check --input-example and UTF-8.':err.message;
    process.stderr.write('Workroom: '+msg+'\n');
    process.exitCode=1;
  }
}
