// Pixel Zeus courier. All art is drawn on a 52-pixel character grid.
(() => {
  'use strict';

  const colours = {
    K: '130e28', a: '211634', h: '302043', b: '53305e', l: '96618b',
    N: '171a37', n: '202749', U: '303962', u: '48568a', B: '788abb',
    C: '63cede', W: 'fff7e6', I: 'c6dded', S: '9ba5cb',
    m: '772a45', c: 'ab433e', s: 'df7551', f: 'ffa867', F: 'ffd495',
    d: '642039', r: 'a92542', R: 'e43243', P: 'ff5755', p: 'ff9291',
    D: '8e3031', e: 'cc4822', o: 'f4701d', y: 'ffab21', Y: 'ffdc56',
    Q: 'fffaac', T: 'e65c9b', V: 'ab83ef', x: '67a7db'
  };
  // Only the sky-facing parts of the palette pick up the amber key light.
  const amber = {
    h: '503044', b: '944447', l: 'f79151', B: 'ffa855', p: 'ffda79',
    I: 'fff8b6', m: 'b94430', c: 'eb6926', s: 'ffad39', f: 'ffdf70', F: 'fff8bd',
    o: 'ff9d17', y: 'ffcc35', Y: 'ffeb7b', Q: 'fffdda', T: 'ffae3f', V: 'ffcf64'
  };
  const keys = ['.', ...Object.keys(colours)];
  const ink = Object.fromEntries(keys.map((k,i) => [k,i]));
  const palettes = Array.from({length:17}, (_,level) => keys.map(k => {
    if (k === '.') return 'transparent';
    if (!amber[k] || level === 0) return '#' + colours[k];
    const channels = [0,2,4].map(i => {
      const a = parseInt(colours[k].slice(i,i+2),16);
      const b = parseInt(amber[k].slice(i,i+2),16);
      return Math.round(a + (b-a) * level/16).toString(16).padStart(2,'0');
    });
    return '#' + channels.join('');
  }));

  const profile = [
    '.......KK....KK....',
    '....KKKhK.KKKbK....',
    '...KBllhhKhlbKK....',
    '.KKVuhhhhhhbhhKKK..',
    '..KhhhaahhhhaahbpK.',
    '.KbhhaahaaahhhKKK..',
    'KuhhaaaaahaaKbafK..',
    '.KhaaahaaahKsffFK..',
    'KhhaaKssKaKsfWKKK..',
    '.KaaKsfmKaKsfWWKKK.',
    '..KaaKssasfffWKKFFK',
    '.KaaaaKcsfffsffffK.',
    '..KKaaKcsssfffaafK.',
    '...KaKcmccsfffffK..',
    '....KKmcccKsssKK...',
    '.....KccssKKKK.....'
  ];
  const skyward = [
    '.....KK...KK.K.....',
    '...KKbKKKKbhKKK....',
    '..KBllhhlhhhbhbpKK.',
    '.KVuhhhhhhaahhKKK..',
    '..KhhaaahhaaKKffFK.',
    '.KhaaaahaaaKsfKKKK.',
    'KuhaaaaaahKsfWKKFK.',
    '.KhaaKKahKssfWWKffK',
    'KhaaKssKaKsfssfFFK.',
    '.KaaKfmKasffsfffaK.',
    '..KaaKsssssffffsFK.',
    '.KKaaKcccssfffffK..',
    '..KaaKmmcccsssKK...',
    '...KaKcmccsKKK.....',
    '....KKccssK........',
    '.....KcsssK........'
  ];
  const coat = [
    '....KKKKKKK....',
    '...KoyYYYYyK...',
    '..KoyYYYYQYyK..',
    '..KeyyyYYyWYK..',
    '..KeyoyyyyKyoK.',
    '.KDeooyyyyKoYK.',
    '.KDeooyyyyoKyK.',
    '.KDeooyyyooKyK.',
    '.KmeeooyooKyK..',
    '.KDdeeeooyKoK..',
    '.KDeeoyyyyoKyK.',
    'KDeoyyoyoooKoK.',
    'KeeyyooeeoooYK.',
    'KoeoeeoooyyyyK.',
    'KDeeeooyyyooeK.',
    '.KmmDDDDDeeDK..',
    '..KKKKKKKKKK...'
  ];
  const pack = [
    '...KKKKK..',
    '..KUKKKnK.',
    '.KBCUuuunK',
    'KCuUNnnNnK',
    'KuUnnNNNnK',
    'KUnNnaaNnK',
    'KnnnNaanUK',
    'KunKKKKnnK',
    'KBCCxUKNnK',
    'KUunnnKNaK',
    'KUnnNnKNaK',
    'KUnnNnKNaK',
    'KnNNNNnaK.',
    '.KKKKKKK..'
  ];

  // Anchor each shoe at its ankle. Frames tip from heel strike to toe-off.
  const shoes = [
    [2,1,['.KKKK.KK..','KBIWKKWWKK','KIWPRWWWWK','KWWWWIIIK.','.KKKKKKK..']],
    [2,1,['.KKKKK....','KBWWPRKK..','KIWPRWWWKK','KWWWWWWWWK','.KKKKKKKK.']],
    [2,1,['.KKKK....','KBWIWK...','KIWPRKKK.','KWWPRWWKK','.KKIWWWWK','...KKKKK.']],
    [2,1,['.KKKK...','KBIWK...','KIWWRK..','.KWPRK..','.KIWWKK.','..KWWWK.','...KIWK.','....KK..']],
    [2,1,['.KKKK...','KBIIWK..','KIWPRK..','.KWPRKK.','.KWWIWK.','..KKWWK.','....KWK.','.....K..']]
  ];
  const fist = ['.KKK.','KfFFK','KsfFK','KcsfK','.KKK.'];
  const point = [
    '...KK..','..KFFK.','..KfFK.','..KfFK.','..KfFK.','.KsfKK.',
    'KFFsfFK','KsfssFK','KcsffK.','.KcsK..','..KK...'
  ];
  const visor = [
    '.......KKKKKKKKK..',
    '.......KsfFFFFFFFK',
    '........KfffsKKKK.',
    '.........KssK.....',
    '..........KsfK....',
    '..........KPRK....',
    '..........KmrK....',
    '..........KYYoK...',
    '..........KoyyK...',
    '..........KoyoK...',
    '.........KeyyoK...',
    '..KKKKKKKoyoeeK...',
    '.KYyyoQyyyyyoDK...',
    'KyoeyoWoyyyeDK....',
    'KoyeeoYeooeDK.....',
    '..KDDDmmmmKK......',
    '...KKKKKKK........'
  ];

  // A half stride has contact, compression, passing, toe-off and two flights.
  // The second leg follows six drawings behind. X and Y are relative to the hip.
  const rise = [30,32,32,30,28,27];
  const legs = [
    [ 7, 8, 10,18,0], [ 6, 9, 4,16,1], [ 4, 9,-2,16,1],
    [ 0,10, -8,17,2], [-4,10,-13,15,3], [-7, 9,-16,10,4],
    [-6, 8,-15, 6,4], [-3, 7,-12, 3,4], [ 1, 7, -8, 3,4],
    [ 6, 6, -4, 9,3], [ 9, 4,  4,12,2], [ 9, 6, 10,16,0]
  ];
  const arms = [
    [-6,-9,-4,-2],[-5,-8,-2,-1],[-3,-6, 2, 0],[ 1,-5, 8,-2],
    [ 6,-5,13,-7],[ 9,-6,16,-11],[10,-7,17,-13],[10,-7,16,-12],
    [ 8,-6,15,-9],[ 5,-5,12,-5],[ 0,-5, 7,-2],[-3,-7, 1,-1]
  ];
  const feet = {
    brake:[[ 4, 9, 14,16,0],[-6,10,-10,15,2]],
    look: [[ 2,10,  5,19,1],[-3,10, -6,19,1]],
    idea: [[ 3,10,  6,19,1],[-4,10, -6,19,1]]
  };

  function drawCourier(ctx, x, feetY, height, pose, timeSeconds, direction=1, intensity=0) {
    if (!ctx || !(height > 0) || ![x,feetY,height].every(Number.isFinite)) return;
    ctx.save();
    try {
      const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;
      const light = Math.max(0,Math.min(1,Number(intensity) || 0));
      const palette = palettes[Math.round(light*16)];
      const frame = Math.floor(((t % 0.64 + 0.64) % 0.64) * 12/0.64 + 1e-8) % 12;
      const search = pose === 'search', braking = pose === 'brake';
      const idea = pose === 'idea', looking = pose === 'look' || idea;
      const moving = !(braking || looking);
      const tick = Math.floor(t*12);
      const sway = Math.sin(tick*0.42), breathe = Math.sin(tick*0.22)>0.58 ? 1 : 0;
      const hip = moving ? rise[frame%6] : braking ? 32 : 29;
      const lean = moving ? (search ? 2 : 4) : braking ? -4 : idea ? -3 : -1;
      const neck = lean + 1;
      const top = hip - 15 + (looking ? breathe : 0);
      const size = 76, origin = 40, above = 9;
      const pixels = new Uint8Array(size*64);
      function dot(x,y,colour) {
        pixels[(y+above)*size + x+origin] = ink[colour];
      }
      function line(x1,y1,x2,y2,colour) {
        const steps = Math.max(Math.abs(x2-x1),Math.abs(y2-y1),1);
        for (let i=0;i<=steps;i++) {
          dot(Math.round(x1+(x2-x1)*i/steps), Math.round(y1+(y2-y1)*i/steps), colour);
        }
      }
      function disk(x,y,r,colour) {
        for (let i=-r;i<=r;i++) {
          const width = Math.floor(Math.sqrt((r+0.25)**2 - i*i));
          for (let j=-width;j<=width;j++) dot(x+j,y+i,colour);
        }
      }
      function stroke(x1,y1,x2,y2,r,colour) {
        const steps = Math.max(Math.abs(x2-x1), Math.abs(y2-y1), 1);
        for (let i=0;i<=steps;i++) {
          disk(Math.round(x1+i*(x2-x1)/steps), Math.round(y1+i*(y2-y1)/steps), r,colour);
        }
      }
      function stamp(rows,x,y,offset,shade) {
        rows.forEach((row,j) => {
          const start = x + (offset ? offset(j) : 0);
          for (let i=0;i<row.length;i++) {
            const c = row[i];
            if (c!=='.') dot(start+i,y+j,shade?.[c] || c);
          }
        });
      }

      function leg([kx,ky,ax,ay,angle],near) {
        const middle = near ? 'U' : 'n', rim = near ? 'u' : 'U';
        const knee = hip+ky, ankle = hip+ay;
        stroke(0,hip-1,kx,knee,3,'K');
        stroke(kx,knee,ax,ankle,2,'K');
        stroke(kx,knee,ax,ankle-2,2,'K');
        stroke(0,hip-1,kx,knee,2,middle);
        stroke(kx,knee,ax,ankle-2,1,middle);
        line(-1,hip,kx-1,knee-1,rim);
        line(kx-1,knee+1,ax-1,ankle-2,rim);
        line(kx,knee-1,kx+1,knee-1,near?'n':'N');
        line(ax-1,ankle-2,ax+1,ankle-2,near?'B':'u');
        const [dx,dy,rows] = shoes[angle];
        stamp(rows,ax-dx,ankle-dy,null,near?null:{W:'S',I:'B',B:'u',R:'m',P:'r'});
      }
      const firstLeg = moving ? legs[frame] : feet[pose][0];
      const secondLeg = moving ? legs[(frame+6)%12] : feet[pose][1];
      leg(secondLeg,false);
      leg(firstLeg,true);

      function arm([elbow,ey,hand,hy],near,kind) {
        const sx=lean+(near?-2:3), sy=top+4;
        const y1=hip+ey, y2=hip+hy;
        const elbowLight=near?'y':'o', dark=near?'e':'D';
        stroke(sx,sy,elbow,y1,3,'K');
        stroke(elbow,y1,hand,y2,2,'K');
        stroke(sx,sy,elbow,y1,2,dark);
        stroke(elbow,y1,hand,y2,1,elbowLight);
        line(elbow,y1+1,hand,y2+1,dark);
        stroke(sx,sy-1,elbow,y1-1,1,elbowLight);
        line(sx-1,sy-2,sx+1,sy-2,near?'Y':'o');
        const sleeveX=Math.round((2*elbow+sx)/3), sleeveY=Math.round((2*y1+sy)/3);
        if (Math.abs(sx-elbow)>Math.abs(sy-y1)) line(sleeveX,sleeveY-2,sleeveX,sleeveY,near?'Q':'o');
        else line(sleeveX-1,sleeveY-1,sleeveX+1,sleeveY-1,near?'Q':'o');
        const cuffX=Math.round((elbow+2*hand)/3), cuffY=Math.round((y1+2*y2)/3);
        disk(cuffX,cuffY,2,'K');
        disk(cuffX,cuffY,1,near?'r':'D');
        dot(cuffX-1,cuffY-1,'P');
        if (kind==='point') stamp(point,hand-3,y2-8);
        else stamp(fist,hand-2,y2-2,null,near?null:{F:'f',f:'s',s:'c',c:'m'});
      }
      const rear = moving ? arms[(frame+6)%12] : braking ? [-10,-5,-15,-2] :
        (idea ? [4,-5,8,-7] : [4,-5,6,1]);
      if (search) stamp(visor,4,hip-24);
      else arm(rear,false);

      // Two loose scarf ends follow slightly different arcs as the runner stops.
      function tail(length,lower) {
        const path = [];
        for (let i=0;i<=length;i++) {
          const a=i/length;
          const wave=Math.sin(tick*0.64-i*0.39+(lower?2:0));
          const drag=looking ? 9*a*a : braking ? 4*a*a : -3*a;
          const tx=neck-2-i;
          const ty=top+Math.round(drag + (lower?3*a:0) + (1+2*a)*wave);
          path.push([tx,ty]);
        }
        for (let i=1;i<path.length;i++) {
          const [x,y]=path[i-1], [xx,yy]=path[i];
          stroke(x,y,xx,yy,2,'K');
        }
        path.forEach(([xx,yy],i)=>{
          dot(xx,yy,lower?'r':'R');
          if (lower) {
            if (i<length-1) dot(xx,yy+1,'d');
            dot(xx,yy-1,'R');
          } else {
            dot(xx,yy-1,i%10<6?'P':'p');
            if (i<length-1) dot(xx,yy+1,'r');
            if (i===length-2) dot(xx,yy,'Y');
          }
        });
      }
      tail(looking ? 10 : 19,true);
      tail(looking ? 15 : braking ? 22 : 27,false);

      const shift = j => Math.round(lean*(1-j/15));
      stamp(pack,-12,top+1+(moving && frame%6===1?1:0),shift);
      stamp(coat,-7,top,shift);
      // Backpack shoulder strap, metal buckle and a fold in the jacket hem.
      line(lean-4,top+1,1,top+12,'K');
      line(lean-3,top+1,2,top+12,'N');
      line(lean-2,top+1,3,top+12,'u');
      line(0,top+10,2,top+10,'I');
      line(-4,top+13,-2,top+12,'o');

      const hx=neck-7+(moving&&!search?1:0), headY=top-14;
      stamp(looking ? skyward : profile,hx,headY);
      // A lifted fringe, glancing eye and ear stud catch the street light.
      if (sway>0.35) {
        line(hx+4,headY+3,hx+1,headY+1,'K');
        dot(hx+3,headY+2,'l');
      }
      dot(hx+6,headY+10,'Q');
      if (looking) {
        dot(hx+15,headY+5,idea?'Q':'W');
        if (idea) {
          line(hx+14,headY+9,hx+16,headY+9,'m');
          line(hx+14,headY+10,hx+15,headY+10,'W');
          dot(hx+13,headY+8,'P');
          line(hx+12,headY+2,hx+14,headY+2,'T');
        }
      } else {
        if (search) {
          line(hx+12,headY+6,hx+15,headY+6,'K');
          dot(hx+15,headY+9,'K');
          dot(hx+15,headY+8,'W');
        }
        if ((tick%42+42)%42===28) {
          line(hx+12,headY+8,hx+16,headY+8,'f');
          line(hx+12,headY+9,hx+16,headY+9,'a');
          line(hx+13,headY+10,hx+15,headY+10,'f');
        }
      }

      const knot = neck-4;
      stroke(knot,top,knot+7,top+1,2,'K');
      stroke(knot,top,knot+7,top+1,1,'R');
      line(knot-1,top-1,knot+5,top,'P');
      line(knot,top+1,knot+5,top+2,'r');
      dot(knot+6,top,'p');

      if (search) {
        const [elbow,ey,hand,hy]=arms[frame];
        arm([elbow-3,ey+1,hand-4,Math.max(hy+3,-7)],true);
        stamp(visor.slice(0,3),4,hip-24);
      }
      else if (braking) arm([-8,-4,-1,-3],true);
      else if (idea) arm([5,-8,11,-14+breathe+(sway>0.6?1:0)],true,'point');
      else if (looking) arm([-5,-4,1,-10+breathe],true);
      else arm(arms[frame],true);

      // Paint merged runs, snapping every edge so fractional sizes stay crisp.
      const scale=height/52, sign=direction<0?-1:1;
      const baseX=Math.round(x), baseY=Math.round(feetY);
      for (let row=0;row<64;row++) {
        const y1=baseY+Math.round((row-above-52)*scale);
        const y2=baseY+Math.round((row-above-51)*scale);
        if (y2===y1) continue;
        const start=row*size;
        for (let i=0;i<size;) {
          const c=pixels[start+i];
          if (!c) { i++; continue; }
          const left=i++;
          while (i<size && pixels[start+i]===c) i++;
          const a=baseX+sign*Math.round((left-origin)*scale);
          const b=baseX+sign*Math.round((i-origin)*scale);
          ctx.fillStyle=palette[c];
          ctx.fillRect(Math.min(a,b),y1,Math.abs(b-a),y2-y1);
        }
      }
    } finally {
      ctx.restore();
    }
  }
  window.drawCourier = drawCourier;
})();
