import math,os,re,subprocess,sys
from pathlib import Path
f=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('last-ferry.mp4')
ff=os.environ.get('FFMPEG','ffmpeg')
def run(*args):return subprocess.run([ff,'-hide_banner','-i',str(f),*args],capture_output=True,check=True)
probe=run('-map','0:a:0','-af','silencedetect=noise=-46dB:d=0.6','-f','null','-').stderr.decode()
actual=re.findall(r'silence_end: (\d+(?:\.\d+)?)',probe)
actual=[float(t) for t in actual if float(t)<46] # End-of-file silence can include AAC padding.
targets=[4,9,24,30,41]
assert len(actual)==5 and all(abs(float(y)-x)<.001 for x,y in zip(targets,actual))
# Compare adjacent film frames at the bow, excluding the changing sky.
fps=int(re.search(r'\b(12|24) fps\b',probe).group(1))
offsets=[-1,0,round(fps*5/12),2*fps]
idx=[n*fps+diff for n in targets for diff in offsets]
sel='+'.join('eq(n\\,'+str(i)+')' for i in idx)
raw=run('-loglevel','error','-vf','select='+sel+',scale=480:270:flags=area,format=gray','-vsync','0','-f','rawvideo','-').stdout
size=480*270
assert len(raw)==size*len(idx)
for at in targets:
 values=[]
 for i in [at*fps+j for j in offsets]:
  t=i/fps;u=t/46;k=u*u*(3-2*u);x=round(151+153*k)+52;y=round(199-math.sin(k*math.pi)*20)+round(1.3*math.sin(t*2.2))-33
  offset=idx.index(i)*size
  values.append(sum(raw[offset+v*480+u]>205 for u in range(x-8,x+9) for v in range(y-8,y+9)))
 print('Lamp at',at,'s. Bright pixels before / on / held / off',values)
 assert values[1]>values[0]+12 and values[2]>values[3]+12
print('Audio and video match all five target times.')
