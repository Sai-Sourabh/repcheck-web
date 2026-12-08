import sys; sys.path.insert(0, '/home/claude/house')
import numpy as np, soundfile as sf, subprocess
from house import *
from scipy.signal import resample_poly
BPM = 120; beat = 60 / BPM; bar = 4 * beat; BARS = 34
chords = [[45, 57, 60, 64, 67], [41, 57, 60, 64, 65], [48, 60, 64, 67, 71], [43, 59, 62, 67, 69]]
S = []
for b in range(BARS):
    if b < 4: S.append(dict(kick=True, kickgain=0.55, hats=True, stabs=True, cut=1300))
    elif b < 22: S.append(dict(kick=True, clap=True, hats=True, hats16=b >= 12, ohat=True, bass=True, stabs=True, pad=True, cut=2600))
    elif b < 30: S.append(dict(hats=True, pad=True, stabs=True, bass=b >= 26, cut=1800))
    elif b < 32: S.append(dict(kick=True, clap=True, hats=True, ohat=True, bass=True, stabs=True, pad=True))
    else: S.append(dict(pad=True, stabs=True, cut=1600))
mix, L = song(BPM, BARS, chords, S, tail=0.0, riser_into=(30 * bar, 3.0), impact_at=30 * bar, filt=4 * bar)
L = int(68 * SR); mix = mix[:L]
# fade out the last 1.5 s
n = int(1.5 * SR); mix[-n:] *= np.linspace(1, 0, n)
# voice chunks: (src start, src end, place at)
a, sr = sf.read('../src/vo.wav'); a = a if a.ndim == 1 else a.mean(1); a = resample_poly(a, SR, sr)
CH = [(0.0, 4.45, 0.7), (4.6, 10.85, 8.4), (11.05, 14.2, 16.3), (14.4, 18.7, 20.6), (18.9, 22.3, 28.3),
      (22.5, 26.55, 32.6), (26.7, 31.95, 44.5), (32.05, 36.25, 52.6), (36.4, 39.39, 61.0)]
vo = np.zeros(L)
for s0, s1, at in CH:
    seg = a[int(s0 * SR):int(s1 * SR)].copy(); f = int(0.02 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    place(vo, hp(seg, 80), at)
env = np.abs(vo); win = int(0.12 * SR); env = np.convolve(env, np.ones(win) / win, 'same')
duck = 1 - 0.78 * np.clip(env / (env.max() * 0.2), 0, 1)
music = mix * duck
voice = vo / (np.max(np.abs(vo)) + 1e-9) * 0.8
out = master(music * 0.36 + voice, 0.79)
sf.write('audio.wav', np.stack([out, out], 1).astype(np.float32), SR)
print('len', len(out) / SR, 'peak', np.abs(out).max())
