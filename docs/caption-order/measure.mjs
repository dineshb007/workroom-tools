// Check the same ASS sentence with different text widths. Use only the included fixtures.
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {assFile, wrapExamples} from './comparison.mjs';
const command=resolve(process.argv[2]||'./render');
const width=1280, height=720, header=Buffer.from('P5\n1280 720\n255\n');
function frame(input) {
  const r=spawnSync(command,['1'],{input});
  if (r.error) throw r.error;
  if (r.status!==0 || r.stdout.length!==header.length+width*height ||
      !r.stdout.subarray(0,header.length).equals(header)) throw Error('Unexpected frame. '+r.stderr.toString());
  return r.stdout.subarray(header.length);
}
function readFirstLine(image) {
  const rows=[];
  for(let y=0;y<height;y++){
    const data=image.subarray(width*y,width*(y+1));
    if(data.some(v=>v>64))rows.push(y);
  }
  // The sample has two lines separated by a gap. Distinguish isolated dots from the line gap.
  let gap=0, split=0;
  for (let n=1;n<rows.length;n++)if (rows[n]-rows[n-1]>gap){
    gap=rows[n]-rows[n-1];split=n;
  }
  if(gap<7 || rows[split-1]-rows[0]<28 || rows.at(-1)-rows[split]<28)return 'check frame';
  const counts=Array.from({length:width},(_,x)=>rows.slice(0,split).filter(y=>image[width*y+x]>64).length);
  const left=counts.findIndex(v=>v>0), right=counts.findLastIndex(v=>v>0);
  const endHeight=(x,step)=>{
    let h=0;
    while(counts[x]>0){h=Math.max(h,counts[x]);x+=step}
    return h;
  };
  const a=endHeight(left,1),b=endHeight(right,-1);
  if(a>0&&a<10&&b>16)return 'left';
  if(b>0&&b<10&&a>16)return 'right';
  return 'check frame';
}
console.log('available_width,automatic,hard_break,paired_per_line,auto_equals_hard,auto_equals_paired');
for(let w=280;w<=600;w+=40) {
  const frames=wrapExamples().map(t=>frame(assFile([t],(width-w)/2)));
  console.log([w,...frames.map(readFirstLine),frames[0].equals(frames[1]),frames[0].equals(frames[2])].join(','));
}
