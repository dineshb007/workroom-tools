import {readFileSync,readdirSync} from 'node:fs';
import {sample,evaluate} from './core.mjs';
import {tools} from '../site/catalog.mjs';
export const home='https://dineshb007.github.io/workroom-tools/';
export const repo='https://github.com/dineshb007/workroom-tools';
export const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
export const sections=[
 ['web-ai','Web & AI','braces','Check model answers, plan token use and prepare website files.'],
 ['office','Office & accounts','edit','Review payment matches and keep a record of agreed tasks.'],
 ['hospitality','Hospitality','bell','Plan room changes, restaurant service and housekeeping.'],
 ['clinic-office','Clinic administration','clock','Use counts to plan reception work without collecting patient details.'],
 ['field-service','Field service','calendar','Organise jobs, materials and visits before the team sets off.'],
 ['architecture','Architecture','crop','Read a drawing, compare scales and plan layouts.'],
 ['engineering','Engineering','turn','Check units and drawing details before handing a job over.'],
 ['design','Graphic design','barcode','Prepare print layouts and check design files.'],
 ['video','Video','subtitles','Prepare a timeline, an edit or a delivery file.'],
 ['audio','Audio','links','Check a recording, plan a session and prepare an export.'],
 ['photography','Photography','crop','Plan a shoot and organise the files afterwards.']
];
const palette=['#97ceff','#cbdb80','#ffcf5b','#b7d9fa','#faa77c','#cbb7ff','#cbdb80','#ffb9ce','#cbb7ff','#ffcf5b','#ff9974'];
const sources=Object.assign({},...readdirSync(new URL('./',import.meta.url)).filter(f=>f.endsWith('.sources.json')).sort().map(file=>JSON.parse(read('library/'+file))));
export const groups=[];
const reserved=new Set(tools.map(t=>t.id));
for(const [i,[slug,title,icon,intro]] of sections.entries()){
 const mod=(await import('./'+slug+'.mjs')).default;
 const list=mod.map(t=>{
  if(reserved.has(t.id)||!/^[a-z][a-z0-9-]{1,46}$/.test(t.id))throw Error('Check slug '+t.id);
  reserved.add(t.id);
  const result=evaluate(t,sample(t));
  if(String(result[t.example[0]])!==String(t.example[1]))throw Error('Sample failed '+t.id);
  return {...t,group:title,category:slug,icon,color:palette[i],path:'library/'+t.id+'/',result};
 });
 groups.push({slug,title,icon,intro,list,color:palette[i],sources:sources[slug]||[]});
}
export const small=groups.flatMap(g=>g.list);
export const primary=tools.map(t=>({...t,path:t.id+'/'}));
export const all=[...primary,...small];
export const extras=[
 {id:'check-local-ai',title:'Check local AI',group:'Model setup',prompt:'Is Ollama running here? Check without downloading anything, then explain my options.'},
 {id:'project-handoff',title:'Pick up a project',group:'Developer workflow',prompt:'I need to start a new chat. Save the goal, the decisions and the next untested step.'},
 {id:'compare-cloud-bills',title:'Compare cloud bills',group:'Cloud costs',prompt:'What changed between these two billing periods? Flag duplicates and keep credits separate.'},
 {id:'check-site-folder',title:'Check a site folder',group:'Web publishing',prompt:'Check my static site for broken images and links when it runs under /demo/.'}
];
export const skillTotal=all.length+extras.length;
export function wrapped(group){
 const body=read('library/'+group.slug+'.mjs');
 if(!/export\s+default\s+/.test(body))throw Error(group.slug);
 return read('library/core.mjs').replace(/^export /gm,'')+'\n'+body.replace(/export\s+default\s+/,'const family = ')+'\n';
}
