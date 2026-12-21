// Pixel Zeus Universe · The night shift. Time in seconds. All motion uses the same clock.
(() => {
  'use strict';
  const tau = Math.PI * 2, { sin, cos, min, max, floor, round, abs, pow } = Math;
  const sat = t => max(0, min(t, 1));
  const mix = (a, b, x) => a + (b - a) * x;
  const range = (t, a, b) => sat((t - a) / (b - a));
  const ease = (t, a, b) => { const x = range(t, a, b); return x*x*(3-2*x); };
  const hump = (t, a, b, c, d) => ease(t, a, b)*(1-ease(t, c, d));
  const seed = i => {const n = sin(i*67.737+9.87)*61543.6542;return n-floor(n);};
  const art = { harbour:'harbour', throne:'olympus', cloud:'clouds', zeus:'thunder-cels' };
  const load = (key,tall=false) => new Promise((resolve,reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Missing '+art[key]));
    const source='art/'+art[key]+(tall?'-tall':'')+'.webp';
    if(key==='harbour')im.fetchPriority='high';
    im.src = source;
  });
  // Crop each cel at its own baseline. Registration is the actor's eye line, not the sheet.
  const poses = [
    [0,61,508,423,244,201], [520,25,500,460,765,206],
    [1028,4,505,482,1283,225], [1,525,511,468,286,655],
    [514,531,491,457,767,663], [1007,542,527,446,1277,637]
  ];
  function brush(c,cx,cy,r,colour,opacity=1) {
    if (r < .5 || opacity<=0) return;
    const g=c.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0,colour);g.addColorStop(1,colour.slice(0,7)+'00');
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=opacity;
    c.fillStyle=g;c.fillRect(cx-r,cy-r,r*2,r*2);c.restore();
  }
  function star(c,x,y,r,tint='#ffe6ae') {
    if (r<.5) return;
    x=round(x);y=round(y);r=round(r);
    c.fillStyle=tint;c.fillRect(x-r,y,2*r+1,1);c.fillRect(x,y-r-1,1,2*r+3);
    if (r>3) {c.fillRect(x-1,y-1,3,3);brush(c,x,y,2.5*r,tint,.32);}
  }
  // A branch grows from the arm towards the bulb and forks into thinner tributaries.
  function fork(c,x,y,u,v,phase,width,intense=false,advance=1) {
    const l=Math.hypot(u-x,v-y), segments=intense?17:24;
    function trace(a,b,d,e,n,s,split=false) {
      const pts=[[a,b]];
      for(let i=1;i<=n;i++) {
        const f=i/n, jag=i===n?0:sin(Math.PI*f)**.42;
        pts.push([round(mix(a,d,f)+(seed(s+i*2)-.5)*l*jag*(split?.102:.152)),
                  round(mix(b,e,f)+(seed(s+i*2+1)-.5)*l*jag*.061)]);
      }
      const end=Math.ceil(n*advance);
      for(const [sw,col] of [[7,intense?'#ff843740':'#a48aff30'],[3,intense?'#ffca71aa':'#c6b6ff99'],[1,'#fffce3']]){
        c.strokeStyle=col;c.lineWidth=max(.68,sw*width*(split?.38:1));c.beginPath();c.moveTo(a,b);
        for (let j=1;j<=end;j++) c.lineTo(...pts[j]);
        c.stroke();
      }
      if(!split) for(const j of [4,7,10,14]) {
        if(j>=end) continue;
        const [p,q]=pts[j],sign=seed(s+j*61)>.5?1:-1;
        trace(p,q,p+sign*l*(.08+.14*seed(j+s)),q+l*.18,5,s+j*37,true);
      }
    }
    c.save();c.lineJoin='bevel';c.globalCompositeOperation='lighter';
    trace(x,y,u,v,segments,phase*347+21);
    c.restore();
  }
  function thought(c,x,y,unit,op) {
    if (op<=0) return;
    c.save();c.globalAlpha*=op;
    const p=max(1,round(unit)),ox=round(x-7*p),oy=round(y-7*p);
    function box(dx,dy,w,h,col){c.fillStyle=col;c.fillRect(ox+dx*p,oy+dy*p,p*w,p*h);}
    const dark='#1c1434',white='#fff2cd';
    box(2,0,11,14,dark);box(0,2,15,10,dark);box(1,1,13,12,dark);
    box(2,1,11,12,white);box(1,2,13,10,white);
    box(1,14,3,3,dark);box(2,14,2,2,white);box(-1,17,2,2,white);
    ['01110','11011','00011','00110','00100','00000','00100','00100'].forEach((row,j)=>{
      for(let i=0;i<5;i++) if(row[i]==='1')box(5+i,3+j,1,1,dark);
    });
    c.restore();
  }
  function lightbulb(c,x,y,r,t) {
    if(t<0) return;
    const sc=ease(t,0,.18)+.16*hump(t,.045,.165,.18,.34);
    if(!sc) return;
    c.save();
    const d=r*sc;
    brush(c,x,y,d*5,'#ff9d25',.69+.05*sin(t*5));
    brush(c,x,y,d*2.3,'#fff87b',.8);
    const p=max(.8,d/7);
    c.translate(round(x),round(y));
    for(let i=0;i<9;i++) {
      const a=(i+.5)*tau/9;
      if(sin(a)>.75) continue;
      const start=d*1.5, len=d*(.45+.7*(1-sat(t/.62))+.10*sin(i+t*5));
      c.fillStyle='#fffda1';
      for(let j=0;j<len;j++) c.fillRect(round(cos(a)*(start+j)),round(sin(a)*(start+j)),max(1,round(p)),max(1,round(p)));
    }
    const rows=['....ggggg....','..ggyyyyygg..','.gyywwwwwyyg.','.gywwwwwwwyg.','gywwwwwwwwwyg','gywwwwwwwwwyg','gywwwwwwwwwyg','gywwwgwgwwwyg','.gywwgwgwwyg.','.gyywwgwwyyg.','..gywwgwwyg..','...gyygyyg...','...ggggggg...','...dwwwwwd...','...daaaawd...','...dwwwwwd...','....ddddd....','.....aaa.....'];
    const col={g:'#ff9d13',y:'#ffea53',w:'#ffffe0',d:'#643247',a:'#e99131'};
    rows.forEach((row,j)=>{
      for (let i=0;i<row.length;i++) if(col[row[i]]) {
        c.fillStyle=col[row[i]];c.fillRect(round((i-6.5)*p),round((j-6)*p),Math.ceil(p),Math.ceil(p));
      }
    });
    c.restore();
    for(let i=0;i<22;i++) {
      const f=(t-.05*seed(i))/1.15;
      if (f<0||f>=1)continue;
      const a=i*2.4,dist=r*(2+seed(i)*4)*(1-(1-f)**3);
      star(c,x+cos(a)*dist,y+sin(a)*dist+r*2.7*f*f,(1-f)*r*.22);
    }
  }

  class Olympus {
    constructor(canvas) {
      this.canvas=canvas;
      this.c=canvas.getContext('2d',{alpha:false});
      this.layers={};
      this.cache={};
    }
    async load(staticOnly=false) {
      const keys=staticOnly?['throne']:['harbour','throne','cloud','zeus'];
      await Promise.all(keys.map(async k=>{
        if(!this.layers[k])this.layers[k]=await load(k,k==='throne'&&this.canvas.clientWidth/this.canvas.clientHeight<.97);
      }));
      this.resize();
    }
    resize() {
      const { clientWidth:w, clientHeight:h }=this.canvas;
      // A fixed fine pixel grid at each viewport keeps art and animated details aligned.
      const scale=min(.83,1024/max(1,w),628/max(1,h));
      const W=round(w*scale),H=round(h*scale);
      if(!W||!H||W===this.w&&H===this.h)return;
      this.w=this.canvas.width=W;this.h=this.canvas.height=H;
      this.cache={};
      const throne=this.layers.throne;
      if(throne && (throne.width<throne.height)!==(W/H<.97)) {
        const tall=W/H<.97;
        load('throne',tall).then(image=>{
          if((this.w/this.h<.97)!==tall)return;
          this.layers.throne=image;delete this.cache.throne;
          if(this.onchange)this.onchange();
        }).catch(()=>{}); // Keep the existing frame if the alternate is unavailable.
      }
    }
    scenery(type) {
      if (this.cache[type]) return this.cache[type];
      const {w,h}=this, src=this.layers[type],sky=type==='throne';
      const bg=document.createElement('canvas');bg.width=w;bg.height=h;
      const g=bg.getContext('2d',{alpha:false}), aspect=src.width/src.height;
      const tall=sky&&aspect<1;
      const dh=sky?max(w/aspect,h*(tall||w/h>=1.07?1:.94)):max(w/aspect,h);
      const dw=dh*aspect;
      const x=round((w-dw)*(sky?.5:mix(.61,.5,sat(w/h-.6))));
      const eyes=tall?.435:max(.47,min(.565,.257+.19*dh/h));
      const y=round(sky?h*eyes-dh*(tall?.434:.421):(h-dh)*.86);
      g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
      g.fillStyle='#0a1135';g.fillRect(0,0,w,h);
      g.drawImage(src,x,y,round(dw),round(dh));
      if(y>0){
        const grad=g.createLinearGradient(0,0,0,y+h*.052);
        grad.addColorStop(0,'#080c27');grad.addColorStop(y/(y+h*.052),'#060f37');grad.addColorStop(1,'#060f3700');
        g.fillStyle=grad;g.fillRect(0,0,w,y+h*.052);
      }
      if(y+dh<h){
        const grad=g.createLinearGradient(0,y+dh-h*.14,0,y+dh);
        grad.addColorStop(0,'#080d2600');grad.addColorStop(1,'#080d26');
        g.fillStyle=grad;g.fillRect(0,y+dh-h*.14,w,h*.5);
      }
      // Light positions are measured on the original drawings at both delivery sizes.
      const pos=(u,v)=>[round(x+dw*u/(tall?852:1672)),round(y+dh*v/(tall?1847:941))];
      return this.cache[type]={bg,pos,x,y,dw,dh,tall,eyes};
    }
    rain(t,k) {
      const {c,w,h}=this;
      c.save();c.globalAlpha*=k;
      const count=round(w*h/2100);
      for(let i=0;i<count;i++){
        const n=seed(i+314), f=(seed(i+924)+t*(1.12+n*.62))%1;
        const x=round(seed(i)*w-f*21+12),y=round(f*h*.985), l=2+round(n*5);
        c.fillStyle=i%3?'#c9d9ff55':'#ffc8ed4a';
        c.fillRect(x,y,1,l);
        if (y>h*.83) {
          c.fillStyle='#f3aece69';c.fillRect(x-3,y,7,1);
        }
      }
      for(let i=0;i<26;i++){
        const p=(seed(i*4)+t*(.7+seed(i)))%1,x=seed(i*8)*w,y=h*(.861+.139*seed(i*6+5));
        c.strokeStyle='rgba(255,186,216,'+(.55*(1-p))+')';c.beginPath();
        c.ellipse(x,y,1+9*p,.32+1.6*p,0,0,tau);c.stroke();
      }
      c.restore();
    }
    petals(t,sky=false) {
      const {c,w,h}=this;
      const n=sky?61:37;
      for(let i=0;i<n;i++) {
        const f=(seed(i+113)+t*(sky?.012+.032*seed(i):.07+.096*seed(i)))%1;
        const a=i*2.319+t*(1+seed(i)), x=round(sky?seed(i*41)*w+sin(a)*6:w*(.67*seed(i)-.22+f*.65)+sin(a)*13);
        const y=round(sky?h*(1-f):h*(.94*f+.027*sin(a)-.012));
        if (sky) {
          if (abs(x-w*.5)<h*.105 && y>h*.3 && y<h*.54)continue;
          if(i%9===0)star(c,x,y,1.5+sin(a)*1.75);
          else {c.fillStyle=i%4?'#ffe38dbb':'#fff6d5';c.fillRect(x,y,1,1+i%2);}
        } else {
          const u=1+floor(seed(i+2.3)*3);
          c.fillStyle=i%3?'#ff8db7d9':'#e85291c9';c.fillRect(x,y,u+round(sin(a*3)),1+round(u*.45));
          c.fillStyle='#ffa8c8e0';c.fillRect(x+1,y-1,u-1,1);
        }
      }
    }
    royal(t) {
      const {w,h,c}=this, {bg,pos,dh,tall}=this.scenery('throne');
      c.drawImage(bg,0,0);
      const z=dh/(tall?1847:941);
      const pulse=floor(t*10)*.1;
      for(let i=0;i<32;i++){
        const glint=pow(max(0,sin(i*43+pulse*2.1)),20);
        if(glint<.15)continue;
        star(c,seed(300+i)*w,seed(700+i)*h*.327,glint*(1+i%3),'#f7e0ff');
      }
      const ratio=1+sin(pulse*3)*.09;
      const gems=tall?[[241,839,0],[607,839,1],[426,654,2],[528,896,3],[135,925,4],[693,1064,5],[361,923,6],[272,1121,7],[721,738,8],[111,707,9]]:[[612,461,0],[1058,461,1],[836,225,2],[967,511,3],[464,490,4],[1222,740,5],[731,552,6],[638,674,7],[1461,328,8],[219,338,9]];
      for (const [x,y,i] of gems) {
        const [u,v]=pos(x,y);star(c,u,v,(.34+.66*pow(max(0,cos(pulse*2.1+i*3.17)),7))*8*z);
      }
      for (const [x,y,k] of tall?[[223,780,60],[168,830,39],[94,921,30],[426,701,47]]:[[493,411,77],[444,460,48],[353,573,36],[832,272,59]]) {
        const [u,v]=pos(x,y);brush(c,u,v,k*z*ratio,'#ffad32',.28+.22*sin(3*pulse+x));
      }
      // Glints travel around the inscribed ring, avoiding the figure in front.
      for(let i=0;i<3;i++){
        const a=Math.PI+(t*.195+i*1.12)%Math.PI;
        const [u,v]=tall?pos(426+167*cos(a),838+167*sin(a)):pos(836+220*cos(a),461+220*sin(a));
        star(c,u,v,z*6*(sin(a)**2));
      }
      const [bx,by]=tall?pos(97,921):pos(372,546),[ex,ey]=tall?pos(222,767):pos(495,370);
      const wave=pulse%4.3;
      if(wave<.32&&bx>0){
        c.save();c.globalAlpha=.62*(1-wave/.32);fork(c,bx,by,ex,ey,round(pulse*10),.65,true);c.restore();
      }
      const blink=(t+1.6)%4.7;
      if(blink<.14 && z>.33) {
        c.save();c.lineWidth=max(1,z*3);c.strokeStyle='#4b2533';c.fillStyle='#ce8c5d';
        for (const [ix,iy] of tall?[[411,801],[445,801]]:[[806,395],[852,395]]) {
          const [u,v]=pos(ix,iy);c.beginPath();c.ellipse(u,v,10*z,4*z,0,0,tau);c.fill();
          c.beginPath();c.moveTo(u-10*z,v);c.quadraticCurveTo(u,v+5*z,u+10*z,v);c.stroke();
        }
        c.restore();
      }
      this.petals(pulse,true);
    }
    draw(t) {
      const {w,h,c}=this;
      if(!this.layers.throne||!w)return;
      c.imageSmoothingEnabled=true;
      c.imageSmoothingQuality='medium';
      if(t>=7.8||!this.layers.harbour){this.royal(t);return;}
      const {bg,pos}=this.scenery('harbour');
      const ascend=ease(t,5.95,7.50), meet=ease(t,2.05,2.9);
      const tiny=w/h<.87, sceneTime=floor(t*10)/10;
      const cityShift=round(h*.33*ascend);
      c.save();c.fillStyle='#091437';c.fillRect(0,0,w,h);c.translate(0,cityShift);
      c.drawImage(bg,0,0);
      const lamp=pos(1438,205);brush(c,...lamp,h*.094,'#ff7432',.45+.06*sin(t*4));
      // Rain over the horizon. The first fork never occupies the whole screen.
      const storm=hump(t,.13,.25,.33,.75);
      if (storm) {
        c.save();c.globalAlpha=storm*.85;
        const hitX=w*(tiny?.2:.36);
        brush(c,hitX,.2*h,h*.46,'#ac9aff',.41);
        fork(c,w*(tiny?.07:.27),-5,hitX,h*.53,floor(t*7),1,false,range(t,.14,.27));
        c.restore();
      }
      this.rain(t,1-.95*ease(t,3.86,4.63));
      this.petals(sceneTime);
      const runnerY=round(h*.875);
      const size=round(min(h*(tiny?.124:.131),w*.24));
      // One full stride covers 72 of the courier's native 52-pixel units.
      // He doubles back on himself. Acceleration flattens into each planted foot.
      const origin=w*.095, goal=w*(tiny?.36:.45);
      const turn=min(.78*w,goal+size*1.55);
      const first=min(1,t/1.81),back=range(t,1.94,2.93);
      const coast=f=>f<.86 ? f/.93 : 1-(1-f)**2/.2604;
      const outward=(turn-origin)*coast(first),returning=(turn-goal)*coast(back);
      const runnerX=round(origin+outward-returning);
      const direction=t>=1.94&&t<2.97?-1:1;
      const stride=(outward+returning)*.64*52/(size*72);
      const step=t<2.94?stride:t;
      const glow=ease(t,4.08,4.41);
      const pose=t<.82?'run':t<1.58?'search':t<1.94?'brake':t<2.74?'run':t<3.04?'brake':t<4.33?'look':'idea';
      const bx=runnerX+round(size*.12),by=runnerY-round(size*1.49)+round(sin(sceneTime*4)*1.2);
      c.save();c.globalAlpha=.53;c.fillStyle='#0b0926';c.beginPath();c.ellipse(runnerX,runnerY,size*.52,2.2,0,0,tau);c.fill();
      c.globalAlpha=.24;c.translate(0,runnerY*1.56);c.scale(1,-.56);
      window.drawCourier(c,runnerX,runnerY,size,pose,step,direction,glow);c.restore();
      if(glow)brush(c,runnerX,runnerY-size*.55,size*1.28,'#ee6722',glow*.24);
      window.drawCourier(c,runnerX,runnerY,size,pose,step,direction,glow);
      thought(c,runnerX+round(size*(.29-.49*ease(t,1.69,2.15))),runnerY-size*1.32+round(sin(t*6)),size/32,hump(t,.61,.81,2.72,3.08));
      c.restore();
      if(t<2.05)return;
      if (cityShift>0) {
        const sky=c.createLinearGradient(0,cityShift,0,cityShift+h*.38);
        sky.addColorStop(0,'#091437');sky.addColorStop(1,'#09143700');
        c.fillStyle=sky;c.fillRect(0,cityShift-1,w,h*.39);
        for(let i=0;i<80;i++){
          if(seed(i+137)*h*.45>cityShift-.5)continue;
          c.fillStyle=i%3?'#7d7cc5':'#deb5a9';
          c.fillRect(round(seed(553+i)*w),round(seed(i+137)*h*.45),1,1);
        }
      }
      const landing=ease(t,6.57,7.28),fade=ease(t,7.08,7.20);
      const {dh,tall,eyes}=this.scenery('throne');
      const eyeX=mix(w*(tiny?.695:.658),w*.5,ascend);
      const eyeY=mix(h*(.274+.124*(1-meet))+.8*sin(t*3),h*(eyes-.044),ascend)+h*.044*landing;
      const width=mix(min(h*(tiny?.47:.493),w*.59),dh*(tall?.36:.78),ascend);
      const poseId=t<3.31?0:t<3.72?1:t<4.01?2:t<4.67?3:t<6.47?4:5;
      const [sx,sy,sw,sh,ex,ey]=poses[poseId];
      const s=width/512;
      const dx=round(eyeX-(ex-sx)*s),dy=round(eyeY-(ey-sy)*s);
      const cloudY=eyeY+width*.387;
      const cloudW=width*1.87;
      const cloudLayer=(x,y,cw,ch)=>c.drawImage(this.layers.cloud,round(x-cw/2),round(y-.455*ch),round(cw),round(ch));
      c.save();c.globalAlpha=meet;
      const haze=1-.4*ascend;
      const r=width*.74;
      const bgGlow=c.createRadialGradient(eyeX,eyeY,0,eyeX,eyeY,r);
      bgGlow.addColorStop(0,'#272467');bgGlow.addColorStop(.42,'#131849e6');bgGlow.addColorStop(1,'#17193900');
      c.fillStyle=bgGlow;c.fillRect(0,0,w,h);
      brush(c,eyeX,eyeY,width*.49,'#fd8234',.41*haze);
      c.save();c.globalAlpha*=.68;cloudLayer(eyeX+width*.045,cloudY-width*.077,cloudW*1.05,cloudW*.273);c.restore();
      const theta=sceneTime*.24;
      c.lineWidth=1;c.strokeStyle='#ffc579bd';
      for(const a of [width*.352,width*.373]){
        c.beginPath();c.arc(eyeX,eyeY,a,0,tau);c.stroke();
      }
      for(let i=0;i<13;i++)star(c,eyeX+cos(theta+i*tau/13)*width*.352,eyeY+sin(theta+i*tau/13)*width*.352,i%3?1:3);
      const sheetScale=this.layers.zeus.width/1536;
      const actor=()=>c.drawImage(this.layers.zeus,sx*sheetScale,sy*sheetScale,sw*sheetScale,sh*sheetScale,dx,dy,round(sw*s),round(sh*s));
      c.save();c.beginPath();c.rect(0,0,w,cloudY+width*.063);c.clip();actor();c.restore();
      cloudLayer(eyeX+2*sin(t*2.4),cloudY,cloudW,cloudW*.291);
      if(poseId===3) {
        // Keep the throwing hand in front of the cloud, with the cloak behind it.
        c.save();c.beginPath();
        for(const [a,b] of [[0,698],[123,696],[213,778],[171,838],[146,946],[89,992],[0,992]])
          c.lineTo(dx+(a-sx)*s,dy+(b-sy)*s);
        c.closePath();c.clip();actor();c.restore();
      }
      c.restore();
      const spark=hump(t,4,4.065,4.24,4.56);
      if(spark) {
        c.save();c.globalAlpha=spark;
        const ux=dx+32*s,uy=dy+395*s;
        brush(c,ux,uy,width*.203,'#ffc139',.83);
        fork(c,ux,uy,bx,by,floor(t*17),max(.84,h*.003),true,range(t,4,4.125));
        brush(c,bx,by,h*.218,'#ffb031',spark*.68);c.restore();
      }
      if (t>=4.115) {
        c.save();c.globalAlpha=1-ease(t,5.98,6.59);
        lightbulb(c,bx,by+cityShift,max(9,size*.229),t-4.115);c.restore();
      }
      if(ascend>0){
        c.save();c.globalAlpha=ease(t,5.98,6.50);
        const yw=h*(1.23-.44*ascend);
        const bank=max(w*1.32,h*1.85);
        for(const side of [-1,1])cloudLayer(w*.5+bank*side*(.45-.15*ascend),yw,bank,bank*.38);
        c.restore();
      }
      if(fade){
        c.save();c.globalAlpha=fade;this.royal(t);c.restore();
        c.save();c.globalAlpha=hump(t,6.78,7.06,7.15,7.8);
        const sweep=ease(t,6.78,7.8);
        const bank=max(w*1.24,h*1.85);
        for(const side of [-1,1])cloudLayer(w*.5+bank*side*(.12+sweep*.74),h*(.82-sweep*.07),bank,bank*.38);
        c.restore();
      }
      if (t>6.9&&t<7.39) {
        const glint=hump(t,6.9,7.12,7.14,7.39);
        brush(c,w/2,h*.535,h*.385*glint,'#ffba66',glint*.63);
      }
    }
  }
  window.Olympus=Olympus;
})();
