"""青屿港 · 潮汐小径 / Tidal Walk. Original 16-bar adaptive score.
Run python score.py, then node sync.cjs. Requires numpy, scipy and imageio-ffmpeg.
"""
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal
import imageio_ffmpeg

root = Path(__file__).resolve().parent
output = root/'wechat'/'music'
output.mkdir(parents=True, exist_ok=True)
rate, beat = 24000, .75
length = int(64*beat*rate)
rng = np.random.default_rng(1509)
piano, trees, mallet, bass, drums = np.zeros((5,length))
pi = np.pi
def clock(seconds):
    return np.arange(round(seconds*rate))/rate

def put(track, onset, samples):
    # Wrap the release of every note through bar one.
    start = round(onset*beat*rate) % length
    n = min(length-start,len(samples))
    track[start:start+n] += samples[:n]
    if n<len(samples):
        track[:len(samples)-n] += samples[n:]

def freq(m):
    return 440*2**((m-69)/12)

def filtered(t, lo, hi):
    f = signal.butter(2,[lo,hi],fs=rate,btype='band',output='sos')
    x = signal.sosfilt(f,rng.normal(size=len(t)))
    return x / x.std()

def key(pos,m,vol,hold):
    t = clock(hold+.75)
    f = freq(m)*rng.uniform(.9996,1.0004)
    # Felt attack, paired strings with a small inharmonic stretch.
    ph = 2*pi*f*t
    x = np.zeros_like(t)
    for k,a in enumerate([1,.47,.17,.079,.052,.021,.013],1):
        arg = ph*k*(1+.000074*k*k)
        strand = .58*np.sin(arg)+.42*np.sin(arg*1.00136)
        x += a*strand*np.exp(-t*(.58+f*.0012+k**1.32*.42))
    x += .095*filtered(t,660,2300)*np.exp(-t*56)
    x *= (1-np.exp(-t*171))*np.exp(-np.maximum(0,t-hold)*10)
    put(piano,pos,x*vol)

def wood(pos,m,vol):
    t=clock(.7)
    ph=2*pi*t*freq(m)
    x=np.sin(ph)*np.exp(-t*7)+.25*np.sin(3.99*ph)*np.exp(-t*29)
    x+=.074*np.sin(7.13*ph)*np.exp(-t*60)
    put(mallet,pos,vol*x*(1-np.exp(-t*480)))

def low(pos,m,vol,duration):
    t=clock(duration+.34)
    ph=2*pi*freq(m)*(t+.00053*(1-np.exp(-t*39)))
    x=np.sin(ph)+.3*np.sin(2*ph)+.11*np.sin(3*ph)
    put(bass,pos,x*vol*(1-np.exp(-t*36))*np.exp(-.94*t-23*np.maximum(0,t-duration)))

# D major. Chord inversions keep the upper voice moving in small steps.
chords=[
 (38,[50,57,61,66,69]),(33,[49,57,59,64,69]),(35,[47,54,57,62,66]),(31,[43,50,59,62,66]),
 (40,[52,59,62,66,67]),(30,[42,50,57,62,66]),(31,[43,50,57,59,66]),(33,[45,52,59,61,64]),
 (38,[50,57,61,64,66]),(37,[49,52,57,59,64]),(35,[47,54,57,62,66]),(33,[45,52,57,61,64]),
 (31,[43,50,57,59,66]),(30,[42,49,57,61,66]),(28,[40,47,55,59,62]),(33,[45,52,57,59,64])]
# Phrases use space between calls, then a higher answer in the second half.
melody=[
 [(0,69),(1.5,73),(2,76),(3,74)],[(.5,71),(2,69)],[(.5,66),(1,69),(2.5,74)],[(0,71),(2.5,69),(3,66)],
 [(.5,67),(1.5,71),(2,76)],[(0,74),(1.5,69),(3,66)],[(.5,62),(1,66),(2.5,69)],[(0,64),(2.5,61)],
 [(0,69),(1,73),(1.5,76),(2.5,78)],[(.5,76),(2,71),(3,73)],[(0,74),(1.5,78),(2,81)],[(0,76),(1.5,73),(3.5,69)],
 [(0,71),(1,74),(2.5,69)],[(0,66),(2,64),(2.5,61)],[(0,62),(1.5,66),(2,67),(3,71)],[(.5,69),(1.5,64),(2,62),(2.5,61)]]
for b,(rootnote,notes) in enumerate(chords):
    p=4*b
    for k,off in enumerate([0,.53,1.02,2.02,3.04]):
        key(p+off+rng.uniform(-.009,.009),notes[[0,1,2,3,1][k]], [.108,.064,.07,.053,.047][k],1.84-.13*k)
    for j,(off,n) in enumerate(melody[b]):
        key(p+off+.023+rng.uniform(-.012,.012),n,.151 if j==0 else .121,1.45 if j==0 else 1.11)
    low(p,rootnote,.196,1.24)
    low(p+2.53,rootnote+7 if b%2==0 else rootnote+12,.109,.56)
    for k,off in enumerate([.54,1.79,2.53,3.53]):
        if (k==1 and b%2) or (k==3 and b%4==3):
            continue
        wood(p+off,notes[[2,3,1,3][k]]+12,[.11,.068,.087,.093][k])
    # Soft kick, brush hats and rim, light swing.
    for off,v in [(0,.25),(2 if b%2 else 2.53,.17)]:
        t=clock(.38)
        kick=np.sin(2*pi*(58*t+1.69*(1-np.exp(-29*t))))
        put(drums,p+off,kick*v*np.exp(-t*14)*(1-np.exp(-t*430)))
    for off in [1.015,3.02]:
        t=clock(.23)
        rim=.33*np.sin(2*pi*412*t)*np.exp(-t*39)+.27*filtered(t,980,3800)*np.exp(-t*23)
        put(drums,p+off,.18*rim*(1-np.exp(-t*500)))
    for k in range(8):
        t=clock(.16)
        hat=filtered(t,5100,9700)*np.exp(-t*42)*(1-np.exp(-t*300))
        put(drums,p+.5*k+.035*(k%2),hat*(.031 if k%2 else .014)*rng.uniform(.78,1.1))

def room(x,amount):
    t=clock(1.78)
    ir=filtered(t,280,4800)*np.exp(-t*3.9)*np.minimum(1,t/.036)
    ir=ir/np.linalg.norm(ir)
    return x+amount*np.fft.irfft(np.fft.rfft(x)*np.fft.rfft(ir,n=length))
t=clock(48)
for lo,hi,speed,v in [(105,490,6,.0045),(900,4200,7,.0028)]:
    trees+=v*filtered(t,lo,hi)*(.71+.29*np.sin(2*pi*speed*t/48))
for beatpos in [7.2,38.62,55.7]:
    for offset,hz in [(0,1560),(.33,1860)]:
        t=clock(.195)
        put(trees,beatpos+offset,.011*np.sin(2*pi*(hz*t+1840*t*t-6300*t**3))*np.sin(pi*t/.195)**2)
# Short guard against codec encoder padding. Musical releases already wrap.
guard=np.minimum(1,np.minimum(np.arange(length),np.arange(length)[::-1])/(rate*.008))
mixes=[room(piano,.245)+trees,bass+room(mallet,.18)+np.roll(mallet,int(.375*rate))*.15,room(drums,.097)]
def encode(path,x,kbps):
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-loglevel','error','-y',
        '-f','f32le','-ar',str(rate),'-ac','1','-i','-','-codec:a','libmp3lame','-b:a',str(kbps)+'k',str(path)],
        input=np.asarray(x,dtype='<f4').tobytes(),check=True)
for name,x,k in zip(['tide','wood','brush'],mixes,[64,48,48]):
    x*=guard
    print(name, 'peak', round(np.max(np.abs(x)),3),'rms',round(np.std(x),4))
    encode(output/(name+'.mp3'),x,k)
# Listening version demonstrates the transition in a single pass.
t=clock(48)
ramp=lambda start: np.clip((t-start)/4,0,1)
preview=mixes[0]+mixes[1]*ramp(9)*.78+mixes[2]*ramp(21)*.86
preview*=np.minimum(1,t/.6)*np.clip((48-t)/3,0,1)
encode(root.parent/'Qingyu-Tidal-Walk.mp3',preview*.84/np.max(abs(preview)),96)
