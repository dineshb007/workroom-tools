import {mkdirSync,readFileSync as read,writeFileSync as write,copyFileSync} from 'node:fs';
import {subtitles} from '../lib/subtitles.mjs';
import exercise from '../docs/last-ferry/case.cjs';

const from='docs/last-ferry/', url='https://dineshb007.github.io/workroom-tools/';
const title='Last Ferry · Practise subtitle timing | Creative Dinesh';
const description='Fix two early subtitles in a short pixel film. Compare the timing, save the SRT and check your edit on your device. No account needed.';

export function film({root,stage,site,web,sample,standalone}) {
 const dir='last-ferry/',canonical=site+dir;
 const files=[sample.srt,subtitles(sample).text], cues=exercise(files);
 const md=JSON.stringify(cues).replaceAll('<','\\u003c');
 const template=read(from+'practice.html','utf8').replace('%%CUES%%',()=>md);
 const css=template.match(/<style>\n([\s\S]*?)<\/style>/)[1];
 const js=template.match(/<script>\n([\s\S]*?)<\/script>/)[1];
 const meta=['<link rel="canonical" href="'+canonical+'">','<meta name="description" content="'+description+'">',
  '<meta property="og:url" content="'+canonical+'">','<meta property="og:title" content="'+title+'">',
  '<meta property="og:description" content="'+description+'">','<meta property="og:type" content="website">',
  '<meta property="og:image" content="'+site+'workroom.png">','<meta name="twitter:card" content="summary_large_image">'];
 if(web)meta.push('<link rel="icon" href="../mark.svg">');
 const make=(target,single)=>{
  mkdirSync(target,{recursive:true});
  for(const file of ['crossing.png','last-ferry.mp4'])copyFileSync(from+file,target+file);
  write(target+'01-before.srt',files[0]);write(target+'02-after.srt',files[1]);
  write(target+'ferry.css',css+'video,video[poster]{image-rendering:pixelated}\n');
  write(target+'ferry.js',js);
  const base=single?url:'../';
  const tool=base+'subtitle-sync/'+(web||single?'':'index.html')+'?example=section';
  const home=base+(web||single?'':'index.html');
  let html=template.replace(/<style>[\s\S]*?<\/style>/,'<link rel="stylesheet" href="ferry.css">')
   .replace(/<script>[\s\S]*?<\/script>/,'<script src="ferry.js" defer></script>')
   .replace(/<meta http-equiv="Content-Security-Policy".*?>/,'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'self\'; script-src \'self\'; img-src \'self\'; media-src \'self\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">')
   .replace('</title>','</title>\n'+meta.join('\n'))
   .replace(url+'subtitle-sync/?example=section',tool)
   .replace('href="'+url+'"','href="'+home+'"');
  if(web)html=html.replace('class="links">','class="links"><a href="../downloads/last-ferry.zip" download>Offline exercise ↓</a>');
  write(target+'index.html',html);
 };
 make(root+'/'+dir,false);
 if(!web&&standalone)make(stage+'/ferry/',true);
 return canonical;
}
