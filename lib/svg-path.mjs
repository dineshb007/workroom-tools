// Coordinates are exact within the documented decimal range. Keep all original
// drawing operands intact, rewriting a relative move only if a new Z affects it.
const lengths={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};
const scale=1000000000n, limit=1000000n*scale;
const number=/[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?/y;

function decimal(s){
 const [mantissa,exponent='0']=s.toLowerCase().split('e');
 const e=Number(exponent);
 if(s.length>48||Math.abs(e)>40)throw Error('Use shorter numbers with exponents between −40 and 40.');
 const digits=BigInt(mantissa.replace('.','')), decimals=(mantissa.split('.')[1]||'').length;
 const power=e-decimals+9, factor=10n**BigInt(Math.abs(power));
 if(power<0&&digits%factor)throw Error('Use at most nine decimal places. No values were rounded.');
 const v=power>=0?digits*factor:digits/factor;
 if(v>limit||v< -limit)throw Error('Keep each number within ±1,000,000.');
 return v;
}
const printable=v=>(v<0n?'-':'')+String((v<0n?-v:v)/scale)+('.'+String((v<0n?-v:v)%scale).padStart(9,'0')).replace(/\.?0+$/,'');
const pair=p=>p.map(printable).join(' ');

function parse(text){
 if(typeof text!=='string'||!text.trim())throw Error('Paste one path’s d value, starting with M or m.');
 if(text.length>64000)throw Error('Please use a path of 64,000 characters or less.');
 if(/[<>"'=]/.test(text))throw Error('Paste only the numbers and commands inside d, without quotes or SVG tags.');
 let i=0,repeat='',point=[0n,0n],part,count=0;
 const groups=[];
 const fail=msg=>{throw Error(msg+' Check character '+(i+1)+'.')};
 function skip(){while(i<text.length&&/[ \t\n\r]/.test(text[i]))i++}
 function start(move){
  part={move,start:point,end:point,closed:false,segments:[]};
  groups.push(part);
 }
 while(i<text.length){
  skip();if(i===text.length)break;
  const explicit=/[a-zA-Z]/.test(text[i])&&Object.hasOwn(lengths,text[i].toUpperCase());
  if(!explicit&&(!repeat||!/[0-9+.,-]/.test(text[i])))fail('Expected a path command.');
  const cmd=explicit?text[i++]:repeat, op=cmd.toUpperCase(), rel=cmd!==op;
  if(!groups.length&&op!=='M')throw Error('A path must start with M or m.');
  if(++count>2000)throw Error('This example handles up to 2,000 command groups.');
  if(op==='Z'){
   point=part.start;part.closed=true;repeat='';continue;
  }
  const values=[],raw=[];
  for(let j=0;j<lengths[op];j++){
   skip();
   if((j||!explicit)&&text[i]===','){i++;skip()}
   let token;
   if(op==='A'&&(j===3||j===4)){
    if(text[i]!=='0'&&text[i]!=='1')fail('An arc flag must be 0 or 1.');
    token=text[i++];
   }else{
    number.lastIndex=i;
    const m=number.exec(text);
    if(!m)fail('Missing a number for '+cmd+'.');
    token=m[0];i=number.lastIndex;
   }
   if(op==='A'&&j<2&&/^[+-]/.test(token))throw Error('Arc radii must be unsigned.');
   values.push(decimal(token));raw.push(token);
  }
  repeat=op==='M'?(rel?'l':'L'):cmd;
  if(part?.closed&&op!=='M')start('');
  const x=point[0],y=point[1];
  if(op==='H')point=[values[0]+(rel?x:0n),y];
  else if(op==='V')point=[x,values[0]+(rel?y:0n)];
  else point=[values.at(-2)+(rel?x:0n),values.at(-1)+(rel?y:0n)];
  if(point.some(v=>v>limit||v< -limit))throw Error('Keep path positions within ±1,000,000.');
  const code=cmd+raw.join(' ');
  if(op==='M')start(code);
  else {part.end=point;part.segments.push(code)}
 }
 if(!groups.some(g=>g.segments.length))throw Error('Add a line or curve after the starting point.');
 return {groups,count};
}

export function inspectPath(text){
 const {groups,count}=parse(text), parts=[],raw=[],blind=[],fixed=[];
 let shift=[0n,0n],anchor=false,changes=0,moved=0;
 for(const g of groups){
  const {move,start,end,closed,segments}=g;
  const relative=!move||move.startsWith('m'), open=!closed&&segments.length>0;
  if(!relative)shift=[0n,0n];
  const rebase=relative&&anchor;
  const draw=segments.join(' '),suffix=closed?'Z':'',added=open?'Z':'';
  const d=move+' '+draw+suffix;
  raw.push(d);blind.push(d+added);
  fixed.push((rebase?'M'+pair(start):move)+' '+draw+suffix+added);
  if(open)changes++;
  if(segments.length){
   if(shift.some(Boolean))moved++;
   parts.push({start:pair(start),end:pair(end),open,shift:pair(shift),rebase});
  }
  // A Z restores the starting position. In the naive version the next m
  // inherits this difference, which can accumulate across several contours.
  anchor=open&&start.some((v,j)=>v!==end[j]);
  if(open)shift=shift.map((v,j)=>v+start[j]-end[j]);
 }
 const output=changes?fixed.join(' '):text.trim();
 if(count+changes>2000)throw Error('The closed version would exceed 2,000 command groups. Try a smaller path.');
 if(output.length>64000)throw Error('The result is too long to check here. Try a smaller path.');
 return {original:raw.join(' '),blind:blind.join(' '),fixed:output,changes,moved,parts};
}
