const assert=require('node:assert/strict');
function parse(srt){
 const seconds=s=>s.split(/[:,]/).map(Number).reduce((r,v,i)=>r*[1,60,60,1000][i]+v,0)/1000;
 return srt.trim().split('\n\n').map(x=>{
   const [n,t,text]=x.split('\n'),[start,end]=t.split(' --> ').map(seconds);
   return {n:Number(n),start,end,text}
 })
}
module.exports=function exercise(files){
 const [before,after]=files.map(parse);
 assert.deepEqual(before.map(c=>c.start),[4,9,22,28,41]);assert.deepEqual(after.map(c=>c.start),[4,9,24,30,41]);
 assert.deepEqual(before.map(c=>c.text),after.map(c=>c.text));
 assert([...before,...after].every(c=>c.end-c.start===2));
 return {before,after,files}
};
