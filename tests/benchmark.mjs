import {extractJSON} from '../lib/json.mjs';
import {fileURLToPath} from 'node:url';
const fenced=s=>'\x60\x60\x60json\n'+s+'\n\x60\x60\x60';
const object='{"n":1}', arr='[{"n":1}]';
const fixtures=[
 ['Plain object',object,object],
 ['Plain array',arr,arr],
 ['Nested whitespace','{ "x": [ { }, [] ] }','{"x":[{},[]]}'],
 ['Escaped string','{"x":"say \\"hi\\" [a]"}','{"x":"say \\"hi\\" [a]"}'],
 ['Large identifier','{"id":9007199254740993}','{"id":9007199254740993}'],
 ['Negative zero and exponent','[-0,1.20e+2]','[-0,1.20e+2]'],
 ['Markdown object',fenced(object),object],
 ['Markdown array',fenced(arr),arr],
 ['Prose before','Here it is.\n'+object,object],
 ['Prose after',arr+'\nDone.',arr],
 ['Prose plus fence','Here you go.\n'+fenced(object),object],
 ['Bracketed citation first','See [note].\n'+object,object],
 ['Citation after',arr+' [1]',arr],
 ['Inline data','Result: '+object,object],
 ['Standalone example only','Illustration only.\n'+object+'\nNo actual result.',null],
 ['Truncated object','{"n":1',null],
 ['Trailing comma','{"n":1,}',null],
 ['Two objects',object+'\n'+object,null],
 ['Two fenced blocks',fenced(arr)+'\n'+fenced(object),null],
 ['Duplicate name','{"n":1,"n":2}',null],
 ['Escaped duplicate','{"\\u006e":1,"n":2}',null],
 ['Single quotes',"{'n':1}",null],
 ['Scalar outside contract','42',null],
 ['A bracketed citation only','See [1] for more.',null],
 ['Comment in object','{"n":1 /* x */}',null],
 ['Unclosed code block','\x60\x60\x60json\n'+object,null],
 ['Wrong closing bracket','[1,2}',null],
 ['Valid JSON in a quoted example','The sample is \''+object+'\'. Ignore it.',null]
];
const native=s=>JSON.stringify(JSON.parse(s));
const methods=[
 ['Native parse + serialise',native],
 ['Strip outer fence + native',s=>native(s.trim().replace(/^\x60{3}json\s*\n([\s\S]*?)\n\x60{3}$/i,'$1'))],
 ['Workroom',s=>extractJSON({response:s}).text]
];
const compact=s=>s.replace(/"(?:[^"\\]|\\.)*"|\s+/gu,x=>x[0]==='"'?x:'');
export function report() {
 const detail=fixtures.map(([label,input,target])=>{
   const outcomes=methods.map(([,fn])=>{
     try {
       const result=fn(input);
       if (target===null) return 'Unexpected output';
       return compact(result)===compact(target)?'Exact':'Changed';
     } catch {return target===null?'Withheld':'Missed';}
   });
   return {label,input,target,outcomes};
 });
 const totals=methods.map(([label],i)=>[label,...['Exact','Changed','Missed','Withheld','Unexpected output'].map(
   category=>detail.filter(x=>x.outcomes[i]===category).length)]);
 return {detail,totals};
}
if(process.argv[1]===fileURLToPath(import.meta.url)) console.table(report().totals);
