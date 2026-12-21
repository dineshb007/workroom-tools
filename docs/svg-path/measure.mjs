// Optional independent import check. Run a copy in its own directory (see README).
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createOpenSCAD} from 'openscad-wasm';

const files=['1-original.svg','2-just-z.svg','3-keep-position.svg','4-reference.svg'];
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');

function measure(stl){
 const vertices=Array.from(stl.matchAll(/vertex\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/g),m=>m.slice(1).map(Number));
 assert(vertices.length>0&&vertices.length%3===0);
 let area=0,momentX=0,minX=Infinity,maxX=-Infinity;
 const mesh=[];
 for(let i=0;i<vertices.length;i+=3){
  const triangle=vertices.slice(i,i+3);
  assert(triangle.flat().every(Number.isFinite));
  mesh.push(triangle.map(p=>p.join(',')).sort().join(' '));
  // The cut is 1 mm high. Sum the areas of the top triangles only.
  if(!triangle.every(p=>Math.abs(p[2]-1)<1e-6))continue;
  const [[x,y],[a,b],[c,d]]=triangle;
  const size=Math.abs((a-x)*(d-y)-(b-y)*(c-x))/2;
  area+=size;momentX+=size*(x+a+c)/3;
  minX=Math.min(minX,x,a,c);maxX=Math.max(maxX,x,a,c);
 }
 assert(area>0);
 return {areaMm2:area,widthMm:maxX-minX,minX,maxX,centroidX:momentX/area,mesh:mesh.sort()};
}

const rows=[],meshes=[];
for(const [i,name] of files.entries()){
 const log=[];
 const app=await createOpenSCAD({noInitialRun:true,print:s=>log.push(s),printErr:s=>log.push(s)});
 for(const file of files)app.getInstance().FS.writeFile('/'+file,read(file));
 const scene=read('boat.scad').replace('version = 1;', 'version = '+(i+1)+';');
 const stl=await app.renderToStl('echo(version());\n'+scene);
 const {mesh,...metrics}=measure(stl);
 assert(!log.some(l=>/ERROR:|WARNING:/.test(l)),JSON.stringify(log));
 meshes.push(mesh);
 rows.push({name,version:log.find(l=>l.startsWith('ECHO:')), ...metrics});
}
assert.equal(rows[3].widthMm,80);
assert.equal(rows[3].areaMm2,1500);
assert.equal(rows[1].widthMm,115);
assert.equal(rows[1].areaMm2,1500);
assert.deepEqual(meshes[2],meshes[3]);
console.log(JSON.stringify({engine:'openscad-wasm 0.0.4',sameTrianglesIgnoringOrderAndWinding:true,rows},null,2));
