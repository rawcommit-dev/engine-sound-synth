"""Follow one harmonic line from a starting frequency.
    python trace.py file a b dt f_start [max_rel_step]
Prints the Hz trace sampled every dt (peak-following on a 12 kHz STFT with
parabolic interpolation; each step may move at most max_rel_step (default 0.12))."""
import sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly, stft
f, a, b, dt, f0 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
step = float(sys.argv[6]) if len(sys.argv) > 6 else 0.12
with sf.SoundFile('refs/' + f) as h:
    sr = h.samplerate; h.seek(int((a - 0.5) * sr)); x = h.read(int((b - a + 1) * sr), always_2d=True).mean(1)
x = resample_poly(x, 1, sr // 12000)
F, T, Z = stft(x, 12000, nperseg=8192, noverlap=8192 - 120)
S = np.abs(Z); T = T + a - 0.5
out, cur = [], f0
for t in np.arange(a, b + 1e-6, dt):
    i = np.argmin(abs(T - t))
    sel = (F > cur * (1 - step)) & (F < cur * (1 + step))
    k = np.flatnonzero(sel)[np.argmax(S[sel, i])]
    y0, y1, y2 = np.log(S[k - 1:k + 2, i] + 1e-12)
    d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + 1e-12)
    cur = F[k] + d * (F[1] - F[0]); out.append(round(float(cur), 1))
print(out)
