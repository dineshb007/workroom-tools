/* Last Ferry. Pixel Zeus with Creative Dinesh. Original 480×270 scene, drawn at 12 fps. */
function ferryFilm(canvas,times) {
  const W=480,H=270,sea=145,ink='#161533',deep='#100f29',gold='#ffbf71';
  canvas.width=W; canvas.height=H;
  const g=canvas.getContext('2d',{alpha:false}),{round:R,sin:S,cos:C,abs:A,floor,PI}=Math;
  g.imageSmoothingEnabled=false;
  let seed;
  const roll=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const n=k=>floor(roll()*k);
  const one=(a,b,x)=>Math.min(1,Math.max(0,(x-a)/(b-a)));
  const ease=(a,b,x)=>{const p=one(a,b,x);return p*p*(3-2*p)};
  function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(R(x),R(y),R(w),R(h))}
  function line(x,y,u,v,c,w=1) {
    const size=Math.max(1,R(Math.max(A(u-x),A(y-v))));
    g.fillStyle=c;
    for(let i=0;i<=size;i++)g.fillRect(R(x+(u-x)*i/size),R(y+(v-y)*i/size),w,w);
  }
  function disc(x,y,r,c){
    for(let j=-r;j<=r;j++){const w=floor(Math.sqrt(r*r-j*j));box(x-w,y+j,w*2+1,1,c)}
  }
  function grad(y,z,stops){
    const h=g.createLinearGradient(0,y,0,z);
    stops.forEach(([at,c])=>h.addColorStop(at,c));return h;
  }
  function haze(x,y,r,color) {
    const h=g.createRadialGradient(x,y,1,x,y,r);
    h.addColorStop(0,color+'b0');h.addColorStop(.48,color+'39');h.addColorStop(1,color+'00');
    g.fillStyle=h;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function light(x,y,size=2,tint=gold) {
    box(x-size,y,size*2+1,1,tint);box(x,y-size,1,size*2+1,tint);box(x,y,1,1,'#fffbd4')
  }
  function sky(t,sun) {
    box(0,0,W,sea,grad(0,sea,[[0,'#171744'],[.26,'#403779'],[.48,'#9d5095'],[.7,'#f17289'],[.89,'#ffae79'],[1,'#ffe0a1']]));
    seed=17;
    for(let i=0;i<145;i++){
      const x=n(W),y=n(76);
      if(i%32===0 && S(i+t*1.3)>.74)light(x,y,1,'#ffd4c8');
      else box(x,y,1,1,S(i+t)>.18?'#ffe7ceaa':'#f4cfef65')
    }
    haze(sun,92,93,'#ff8f6a');
    disc(sun,92,34,grad(58,126,[[0,'#fff8c2'],[.36,'#ffdb9a'],[.78,'#ff9d87'],[1,'#f77989']]));
    for(let y=95;y<122;y+=5) box(sun-36,y,72,y<111?1:2,'#f87f8a88');
    seed=89;
    for(let j=0;j<34;j++){
      const x=((n(715)+206-t*(.28+roll()))%715)-150, y=10+n(100),w=30+n(89);
      const c=y<61?'#32296fa0':y<86?'#854184a8':'#cc5b86d8';
      for(let i=0;i<24;i++){
        const k=n(w),h=1+floor((1-A(k/w-.5)*2)*(2+n(10)));
        box(x+k,y-h,4+n(23),h,c);
        if(i%3===0)box(x+k,y,5+n(21),1,y<42?'#8f4d9390':'#fc8e96ad')
      }
    }
    for(let i=0;i<3;i++)for(let x=0;x<W;x++){
      const u=x+t*(.4+i*.2);
      const y=R(113+i*8+S(u*.037+i*3)*6+C(u*.081+i)*2.7+S(u*.14+i*7)*1.6+S(u*.43)*.72);
      box(x,y,1,sea-y,['#c66289','#a34f87','#714480'][i]);
    }
  }
  function tower(x,y,w,h,c,t) {
    box(x,y,w,h,c);
    box(x,y,2,h,'#ff97934d');
    box(x+w-4,y,4,h,'#150f382a');
    for(let j=4;j<h-1;j+=4) for(let i=3;i<w-1;i+=4){
      const v=n(13);
      if(v<7)box(x+i,y+j,n(2)+1,1,v===1?'#ffdfa5':v<4?'#f18a91b0':'#9683c6a8')
    }
    if(w>17){box(x+3,y-3,w-7,3,c);box(x+w-7,y-8,1,6,c);if(S(t*2+x*.01)>0)box(x+w-7,y-9,1,1,'#ff9e94')}
  }
  function city(t,camera){
    seed=413;
    for(let i=0;i<62;i++){
      const x=i*12-R(camera*.38),h=7+n(32),w=10+n(11);
      tower(x,138-h,w,h,'#644178',t);
    }
    // A stepped spire and small terraces along the creek.
    const x=245-R(camera*.46);
    for(let j=0;j<9;j++) {
      const u=x+j*2-(j%2),w=33-4*j,b=89-j*6;
      box(u,b,w,138-b,'#3d326b');
      box(u,b,Math.max(1,floor(w*.42)),137-b,'#70437e');
      box(u,b,1,133-b,'#ffa395');
      if(j<7)for(let y=b+2;y<134;y+=4)box(u+2,y,w-3,1,n(4)?'#95629c':'#ff9f92');
    }
    line(x+16,46,x+16,22,'#4e3466');light(x+16,22,1,'#ffbd94');
    seed=671;
    for(let i=0;i<46;i++){
      const xx=i*17-R(camera*.71),h=5+n(24);
      tower(xx,142-h,13+n(13),h,'#3c3264',t)
    }
    seed=12;
    for(let i=0;i<39;i++){
      const xx=i*22-camera,h=4+n(11);
      if(i%5===1) {
        box(xx+4,121,15,22,'#241f4d');box(xx+3,120,17,2,'#17183e');
        for(let k=0;k<3;k++){box(xx+6+4*k,123,2,5,'#a46486');line(xx+6+4*k,121,xx+4+4*k,118,ink)}
      }
      box(xx,sea-h,23,h,'#25204a');
      for(let j=0;j<6;j++){let a=xx+3+j*3;box(a,sea-h+2,2,h-4,n(3)?'#98537a':'#ffbb79')}
      if(i%3===0)palm(xx+15,sea-3,10+n(9),ink);
      if(i%4===2){haze(xx,143,11,'#fc6945');light(xx,143,2)}
    }
    box(0,sea-2,W,2,'#1d193f');
    for(let i=0;i<166;i++)box(n(W),sea-3-n(2),1+n(3),1,n(3)?'#f08987':'#ffdf9e')
  }
  function palm(x,y,h,c){
    const top=x+h*.11,v=y-h;
    line(x,y,top,v,c,Math.ceil(h/18));
    for(let k=-4;k<5;k++){
      const end=k*h*.14,hi=h*(.18+.11*C(k*2));
      for(let i=0;i<=16;i++){
        const f=i/16;
        const a=R(top+end*f),b=R(v-4*hi*(1-f)*f+h*.19*f);
        box(a,b,1+R(h/24),1+R((1-f)*h*.13),c);
        if(i%2)line(a,b,a+Math.sign(k)*2,b+3,c)
      }
    }
  }
  function water(t,sun,camera) {
    box(0,sea,W,H-sea,grad(sea,H,[[0,'#975288'],[.08,'#523876'],[.33,'#392967'],[.62,'#251f51'],[1,'#100f2a']]));
    seed=325;
    for(let j=0;j<1790;j++){
      const y=n(125),x=(n(600)+600-R(camera*.5+y*.02*t+3*S(j+y*.5+t*1.7)))%600-35;
      const w=2+n(4+floor(y/6)),lightness=n(4);
      box(x,sea+y,w,1,['#2618466c','#211948a0','#aa509435','#a370b430'][lightness])
    }
    seed=4292;
    for(let i=0;i<49;i++){
      const x=i*18-camera,h=5+n(51);
      for(let j=0;j<26;j++){
        const y=n(h),k=x+n(8)+R(S(i+t*1.5+y)*y*.14),w=1+n(1+y/6);
        box(k,sea+y,w,1,j%3===2?'#ffad7d84':'#ff739449')
      }
    }
    seed=456;
    for(let i=0;i<435;i++){
      const y=n(125),w=1+n(6+y*.13),x=sun-w*.5+(roll()-.5)*(45+y*.8)+9*S(y+t*1.5);
      box(x,sea+y,w,1,y<34?['#ffce8cbc','#ff9d92de','#ffda9d7a'][n(3)]:y<88?'#fb7c9993':'#e858934e')
    }
  }
  function ferry(x,y,t,flash,speed) {
    const bob=R(1.3*S(t*2.2)),z=y+bob;
    // Broken reflection follows the hull. Only the bow lamp marks the audio.
    seed=387;
    for(let k=0;k<326;k++){
      let j=n(42),u=x+n(104)-52+j*S(t*2+j)*.28;
      box(u,z+j,1+n(15),1,j>24?'#100e34a6':'#130e2d');
      if(k%6===1)box(x-25+n(51),z+j,2+n(6),1,'#ee6b5a51')
    }
    for(let k=0;k<45;k++){
      const j=n(47);
      box(x+51+S(t*2.7+j)*j*.19+n(6),z+j,n(8)+1,1,flash>.1?'#ffe798ac':'#f37c5e70')
    }
    seed=19;
    for(let i=0;i<153;i++){
      const drift=(((i*13.5+t*31)%118)/118);
      const j=R(drift*(15+n(16))*speed);
      const u=x-31-drift*114*speed+S(t*2+i)*4;
      box(u,z-1+j,1+n(7),1,i%5===0?'#ffcda3':'#a876a4ac');
    }
    g.save();g.translate(x,z);
    box(-50,-9,94,9,ink);
    for(let i=0;i<12;i++){
      const right=50+i+(i>9?3:0),left=-48-Math.min(8,i);
      box(left,-i,right-left,1,i===7?'#b34d55':i===9?'#7f364b':deep);
    }
    line(-56,-11,41,-11,'#f49c65');line(41,-11,64,-15,'#f49c65');
    line(43,-10,63,-14,'#863b50',2);line(-54,-10,-60,-14,ink);
    for(let k=0;k<18;k++)box(-46+k*5,-8,3,1,k%3?'#6d3d55':'#a34d51');
    box(-9,-50,2,41,deep);
    for(let i=0;i<13;i++){
      const h=R(i*.12+S(i*.42+t*3)*.94);
      box(-9-i,-49+h,1,i<9?6:4,'#ff584f');box(-9-i,-49+h,1,1,'#ffc47c')
    }
    box(-35,-28,65,17,'#703748');
    for(let k=0;k<5;k++){
      let a=k*13-34;
      box(a,-27,11,16,grad(-27,-11,[[0,'#f3724e'],[.38,'#ffc371'],[1,'#bc5842']]));
      box(a+1,-27,10,2,'#772d48');
      box(a+9,-25,1,12,'#ffd790');
    }
    for(let k=0;k<6;k++)box(k*13-36,-33,2,22,ink);
    for(const [a,h] of [[-28,2],[-13,0],[-5,2],[13,2],[20,1]]){
      disc(a,-17-h,2,ink);box(a-2,-15-h,5,h+5,ink);box(a+2,-17-h,1,2,deep)
    }
    for(let i=0;i<7;i++)box(-42+i*2,-29-i,80-i*4,1,i<2?deep:i===6?'#ffb077':i===5?'#e55245':'#a63858');
    for(let i=-40;i<38;i+=7)box(i,-30,4,2,'#4d254a');
    line(-33,-34,-8,-40,deep);line(-8,-40,33,-34,deep);
    for(let i=-31;i<37;i+=9)box(i,-29,2,1,'#ffdb91');
    haze(-3,-20,17,'#ff9644');box(-4,-27,2,2,'#fff2ab');
    box(35,-19,5,9,'#773147');box(35,-19,1,8,gold);
    disc(38,-22,2,ink);box(36,-20,4,9,ink);
    line(38,-18,43,-16,ink,2);line(40,-11,44,-17,ink);
    box(51,-30,2,18,deep);line(49,-30,55,-30,deep);
    box(50,-36,5,6,ink);
    box(51,-35,3,5,'#ff965a');box(52,-35,2,4,'#ffce7c');box(49,-36,7,1,ink);
    box(51,-38,3,2,ink);
    if(flash>0) {
      g.globalAlpha=flash;
      haze(52,-33,47,'#ffac47');haze(52,-33,16,'#fff478');
      line(44,-41,60,-25,'#ffe997');line(44,-25,60,-41,'#ffe997');
      light(52,-33,16,'#ffe99a');disc(52,-33,4,'#fffaaf');light(52,-33,6,'#ffffff');
      g.globalAlpha=1;
    }
    for(let k=0;k<2;k++){const a=k?32:-40;disc(a,-7,5,deep);disc(a,-7,4,'#413251');disc(a,-7,2,deep);box(a-1,-11,3,1,'#99636b')}
    for(let i=0;i<54;i++){
      const u=(i*7.42+t*22)%110;
      box(55-u,R(S(u*.6+t*2))+1,1+R(u%3),1,u%8<2?'#fee6b5':'#9e709c')
    }
    g.restore()
  }
  function pier(x,y,side){
    g.save();g.translate(R(x),y);g.scale(side,1);
    box(-220,-8,220,8,deep);box(-220,-9,220,1,'#db6855');
    for(let i=0;i<7;i++){
      let a=-12-i*32;
      box(a-2,-23,6,53,deep);box(a-3,-24,8,3,ink);box(a+3,-24,1,20,'#ef875d');
      if(i<6)for(let j=0;j<32;j++)box(a-j,-20+S(j*PI/32)*6,1,2,deep);
      for(let j=0;j<26;j++)box(a+R(S(j*1.27)*3),31+j,7,1,ink)
    }
    box(-33,-74,3,66,deep);line(-32,-74,-22,-74,deep,2);
    box(-25,-72,7,7,'#ffae68');box(-27,-74,11,2,deep);box(-25,-65,7,2,deep);
    haze(-22,-68,25,'#fa6842');box(-23,-72,4,7,'#ffe2a1');
    palm(-89,-7,77,deep);palm(-107,-8,54,ink);
    g.restore()
  }
  function birds(t){
    for(let i=0;i<5;i++){
      const x=R(598-19*t+17*i),y=R(50+S(t*.45+i)*10+i*4);
      const h=R(2.4*S(t*5+i));
      line(x,y,x-3,y-h,ink);line(x-3,y-h,x-5,y-h+1,ink);
      line(x,y,x+3,y-h,ink);line(x+3,y-h,x+5,y-h+1,ink)
    }
  }
  return t=>{
    const k=ease(0,46,t),camera=R(225*k),sun=R(360-41*k);
    const x=R(151+153*k),y=R(199-S(k*PI)*20),speed=.15+.85*S(k*PI);
    let flash=0;
    for(const at of times)if(t>=at&&t<at+2)flash=Math.max(flash,1-ease(at+.33,at+2,t));
    sky(t,sun);city(t,camera);water(t,sun,camera);birds(t);
    ferry(x,y,t,flash,speed);
    pier(114-262*ease(0,13,t),206,1);
    pier(623-276*ease(33,46,t),206,-1);
  }
}
