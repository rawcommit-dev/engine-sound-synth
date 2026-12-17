"""Engine sound analysis: band balance, order tracking, texture metrics.

Offline only. Usage:
    python metrics.py compare <renderDir> [--json out.json]   # all segments vs references
    python metrics.py score <renderDir>                        # compact table

Every metric works on a mono fold. The RPM trace comes from the segment
definition (harmonic lines read from the recording); `track_rpm` refines it
from the audio itself (harmonic summation + Viterbi) and is used to report
tracking error, not to replace the given trace.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly, stft, butter, sosfiltfilt

HERE = os.path.dirname(os.path.abspath(__file__))
REFS = os.path.join(HERE, 'refs')
BANDS = [38, 100, 170, 260, 400, 620, 950, 1500, 2400, 4000, 6000]


def load_segments():
    out = subprocess.run(['node', '-e', "const s=require('./scenarios.cjs');console.log(JSON.stringify(s))"],
                         cwd=HERE, capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def read_ref(seg):
    length = (len(seg['hz']) - 1) * seg['dt']
    with sf.SoundFile(os.path.join(REFS, seg['file'])) as f:
        sr = f.samplerate
        f.seek(int(round(seg['a'] * sr)))
        x = f.read(int(round(length * sr)), dtype='float64', always_2d=True)
    return x.mean(1), sr


def read_wav(path):
    x, sr = sf.read(path, dtype='float64', always_2d=True)
    return x.mean(1), sr


def to12k(x, sr):
    g = np.gcd(12000, sr)
    return resample_poly(x, 12000 // g, sr // g)


def spectrogram(x12, n=2048, hop=240):
    frames = np.lib.stride_tricks.sliding_window_view(x12, n)[::hop] * np.hanning(n)
    return np.abs(np.fft.rfft(frames)) ** 2


def rpm_curve(seg, nframes, hop_s=0.02, n=2048, fs=12000):
    t = np.arange(nframes) * hop_s + n / fs / 2
    return np.interp(t, np.arange(len(seg['hz'])) * seg['dt'], np.array(seg['hz']) * seg['k'])


# ---------------------------------------------------------------- band metric
def band_power(x, sr):
    """Per-frame relative power in BANDS (as docs/calibration.md)."""
    s = spectrogram(to12k(x, sr))
    freq = np.arange(s.shape[1]) * 12000 / 2048
    s[:, freq < 38] = 0
    s /= s.sum(1, keepdims=True) + 1e-30
    return np.array([s[:, (freq >= lo) & (freq < hi)].sum(1) for lo, hi in zip(BANDS, BANDS[1:])]).T


def db(p):
    return 10 * np.log10(p + 1e-5)


def band_mae(ref, syn, sr_r, sr_s):
    a, b = band_power(ref, sr_r), band_power(syn, sr_s)
    m = min(len(a), len(b))
    return float(np.mean(np.abs(db(a[:m]) - db(b[:m]))))


def band_split(ref, syn, sr_r, sr_s):
    """Split the frame-wise band error into the error of the mean band balance
    (bias, dB) and the frame-to-frame fluctuation of each band (std, dB).
    Two independent random processes with equal statistics still give a
    frame-wise MAE > 0, so band_mae alone penalizes texture."""
    a, b = db(band_power(ref, sr_r)), db(band_power(syn, sr_s))
    m = min(len(a), len(b)); a, b = a[:m], b[:m]
    bias = float(np.mean(np.abs(a.mean(0) - b.mean(0))))
    return bias, [round(float(a.std(0).mean()), 2), round(float(b.std(0).mean()), 2)]


# ---------------------------------------------------------------- multi-res STFT
def mrstft(ref, syn, sr_r, sr_s):
    """Multi-resolution log-magnitude distance on mel-ish bands, level-normalized (dB)."""
    x, y = to12k(ref, sr_r), to12k(syn, sr_s)
    m = min(len(x), len(y)); x, y = x[:m], y[:m]
    x /= np.sqrt(np.mean(x ** 2)) + 1e-12; y /= np.sqrt(np.mean(y ** 2)) + 1e-12
    errs = []
    for n in (256, 1024, 4096):
        f, _, X = stft(x, 12000, nperseg=n, noverlap=n * 3 // 4)
        _, _, Y = stft(y, 12000, nperseg=n, noverlap=n * 3 // 4)
        edges = np.geomspace(38, 6000, 33)
        def bands(S):
            P = np.abs(S) ** 2
            return np.array([P[(f >= lo) & (f < hi)].mean(0) if np.any((f >= lo) & (f < hi)) else np.zeros(P.shape[1])
                             for lo, hi in zip(edges, edges[1:])])
        bx, by = bands(X), bands(Y)
        k = min(bx.shape[1], by.shape[1])
        # time-averaged spectral shape + frame-wise spectral convergence
        errs.append(np.mean(np.abs(10 * np.log10(bx[:, :k].mean(1) + 1e-9) - 10 * np.log10(by[:, :k].mean(1) + 1e-9))))
    return float(np.mean(errs))


# ---------------------------------------------------------------- order analysis
ORDERS = np.arange(0.5, 24.01, 0.5)


def order_spectrum(x, sr, seg):
    """Order magnitudes (dB, normalized) from angle-domain resampling.

    The signal is resampled so that one 720-degree cycle = 256 samples; the
    DFT over whole cycles puts engine orders exactly on bins (order o → bin 2o
    per cycle)."""
    x12 = to12k(x, sr)
    t = np.arange(len(x12)) / 12000
    rpm = np.interp(t, np.arange(len(seg['hz'])) * seg['dt'], np.array(seg['hz']) * seg['k'])
    cycles = np.cumsum(rpm / 60 / 2) / 12000           # 720-degree cycles elapsed
    per = 256
    ncyc = int(cycles[-1])
    if ncyc < 4:
        return None
    grid = np.arange(ncyc * per) / per
    xa = np.interp(grid, cycles, x12)
    # 4-cycle blocks, Hann; orders o at bin 4 * 2o = 8o
    B = 4
    nb = ncyc // B
    frames = xa[:nb * B * per].reshape(nb, B * per) * np.hanning(B * per)
    S = np.abs(np.fft.rfft(frames, axis=1)) ** 2
    bins = (ORDERS * 2 * B).astype(int)
    mags = S[:, bins]
    tot = S[:, 2:].sum(1, keepdims=True) + 1e-30
    # crank-synchronous fraction: energy exactly on half-order bins vs all energy
    sync = mags.sum(1) / tot[:, 0]
    # harmonic width: energy in ±1 bin around each order relative to the centre bin
    side = (S[:, np.maximum(bins - 1, 0)] + S[:, bins + 1]) / 2
    width = np.mean(10 * np.log10((side.sum(1) + 1e-30) / (mags.sum(1) + 1e-30)))
    return {
        'orders': 10 * np.log10(mags.mean(0) / tot.mean() + 1e-9),
        'frames': 10 * np.log10(mags / tot + 1e-9),
        'sync': float(np.mean(sync)),
        'width_db': float(width),
    }


def cycle_variability(x, sr, seg):
    """Cycle-to-cycle variability: normalized RMS difference between successive
    720-degree cycles in the angle domain (0 = identical cycles)."""
    x12 = to12k(x, sr)
    sos = butter(4, [40, 3000], 'bandpass', fs=12000, output='sos')
    x12 = sosfiltfilt(sos, x12)
    t = np.arange(len(x12)) / 12000
    rpm = np.interp(t, np.arange(len(seg['hz'])) * seg['dt'], np.array(seg['hz']) * seg['k'])
    cycles = np.cumsum(rpm / 60 / 2) / 12000
    per = 256
    ncyc = int(cycles[-1])
    if ncyc < 3:
        return float('nan')
    xa = np.interp(np.arange(ncyc * per) / per, cycles, x12).reshape(ncyc, per)
    xa /= np.sqrt((xa ** 2).mean(1, keepdims=True)) + 1e-12
    d = xa[1:] - xa[:-1]
    return float(np.sqrt((d ** 2).mean()) / np.sqrt(2))


def hnr(x, sr, seg):
    """Harmonic-to-noise ratio (dB): power within ±3 % of half-orders vs rest, 50–4000 Hz."""
    x12 = to12k(x, sr)
    s = spectrogram(x12, 4096, 240)
    freq = np.arange(s.shape[1]) * 12000 / 4096
    rpm = rpm_curve(seg, len(s), n=4096)
    f0 = rpm / 120  # half order
    band = (freq > 50) & (freq < 4000)
    h = np.zeros(len(s)); tot = np.zeros(len(s))
    for i in range(len(s)):
        k = freq / f0[i]
        near = np.abs(k - np.round(k)) * f0[i] < np.minimum(0.2 * f0[i], np.maximum(4, 0.015 * freq))
        h[i] = s[i, band & near].sum(); tot[i] = s[i, band].sum()
    return float(10 * np.log10(np.mean(h) / (np.mean(tot - h) + 1e-30)))


def modulation(x, sr):
    """Amplitude-modulation spectrum of the 100–2000 Hz envelope: energy share 2–30 Hz
    (slow 'life') and 30–200 Hz."""
    x12 = to12k(x, sr)
    sos = butter(4, [100, 2000], 'bandpass', fs=12000, output='sos')
    env = np.abs(sosfiltfilt(sos, x12))
    env = resample_poly(env, 1, 30)  # 400 Hz
    env = env - env.mean()
    P = np.abs(np.fft.rfft(env * np.hanning(len(env)))) ** 2
    f = np.fft.rfftfreq(len(env), 1 / 400)
    tot = P[(f > 0.5)].sum() + 1e-30
    return {'mod_slow': float(P[(f >= 2) & (f < 30)].sum() / tot), 'mod_fast': float(P[(f >= 30) & (f < 200)].sum() / tot)}


def envelope_stats(x, sr):
    """Short-term (10 ms) level std (dB) and crest factor; transient density
    (onsets per second from spectral flux above 2 kHz)."""
    x12 = to12k(x, sr)
    w = 120
    e = np.sqrt(np.convolve(x12 ** 2, np.ones(w) / w, 'valid')[::w] + 1e-12)
    lev = 20 * np.log10(e)
    crest = 20 * np.log10(np.max(np.abs(x12)) / (np.sqrt(np.mean(x12 ** 2)) + 1e-12))
    s = spectrogram(x12, 256, 60)
    hi = s[:, 43:]  # > 2 kHz
    flux = np.maximum(0, np.diff(np.log(hi + 1e-12), axis=0)).mean(1)
    thr = np.median(flux) + 3 * np.std(flux)
    onsets = np.sum((flux[1:-1] > thr) & (flux[1:-1] >= flux[:-2]) & (flux[1:-1] >= flux[2:]))
    return {'lvl_std_db': float(np.std(lev)), 'crest_db': float(crest), 'transients_per_s': float(onsets / (len(x12) / 12000))}


def track_rpm(x, sr, seg, orders=(1, 1.5, 2, 2.5, 3, 4, 5, 6, 8), search=0.25):
    """Harmonic-summation RPM tracker with Viterbi smoothing around the given
    trace (±search). Returns median relative deviation from the given trace."""
    x12 = to12k(x, sr)
    s = np.sqrt(spectrogram(x12, 4096, 240))
    freq = np.arange(s.shape[1]) * 12000 / 4096
    base = rpm_curve(seg, len(s), n=4096)
    cand = np.linspace(1 - search, 1 + search, 81)
    score = np.zeros((len(s), len(cand)))
    for i in range(len(s)):
        r = base[i] * cand
        for o in orders:
            f = r * o / 60
            score[i] += np.log(np.interp(f, freq, s[i]) + 1e-9)
    # Viterbi: penalize jumps between neighbouring candidates
    pen = 2.0 * np.abs(np.subtract.outer(np.arange(len(cand)), np.arange(len(cand))))
    acc = score[0].copy(); back = np.zeros_like(score, dtype=int)
    for i in range(1, len(s)):
        tot = acc[:, None] - pen
        back[i] = np.argmax(tot, 0)
        acc = tot[back[i], np.arange(len(cand))] + score[i]
    path = [int(np.argmax(acc))]
    for i in range(len(s) - 1, 0, -1):
        path.append(back[i, path[-1]])
    path = cand[np.array(path[::-1])]
    return float(np.median(np.abs(path - 1)))


def loudness_db(x):
    return float(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12))


# ---------------------------------------------------------------- comparison
def compare_segment(seg, syn_path):
    ref, sr_r = read_ref(seg)
    syn, sr_s = read_wav(syn_path)
    n = min(len(ref) / sr_r, len(syn) / sr_s)
    ref = ref[:int(n * sr_r)]; syn = syn[:int(n * sr_s)]
    out = {'band_mae': band_mae(ref, syn, sr_r, sr_s), 'mrstft': mrstft(ref, syn, sr_r, sr_s)}
    out['band_bias'], out['band_std'] = band_split(ref, syn, sr_r, sr_s)
    oa, ob = order_spectrum(ref, sr_r, seg), order_spectrum(syn, sr_s, seg)
    if oa and ob:
        sel = ORDERS <= 12
        out['order_err'] = float(np.mean(np.abs(oa['orders'][sel] - ob['orders'][sel])))
        for k in ('sync', 'width_db'):
            out[k] = [round(oa[k], 3), round(ob[k], 3)]
        # temporal variation of each order (dB std over 4-cycle blocks)
        out['order_var'] = [round(float(np.mean(np.std(oa['frames'][:, sel], 0))), 2),
                            round(float(np.mean(np.std(ob['frames'][:, sel], 0))), 2)]
    out['cycle_var'] = [round(cycle_variability(ref, sr_r, seg), 3), round(cycle_variability(syn, sr_s, seg), 3)]
    out['hnr_db'] = [round(hnr(ref, sr_r, seg), 2), round(hnr(syn, sr_s, seg), 2)]
    ma, mb = modulation(ref, sr_r), modulation(syn, sr_s)
    out['mod_slow'] = [round(ma['mod_slow'], 3), round(mb['mod_slow'], 3)]
    ea, eb = envelope_stats(ref, sr_r), envelope_stats(syn, sr_s)
    for k in ea:
        out[k] = [round(ea[k], 2), round(eb[k], 2)]
    out['rpm_dev'] = [round(track_rpm(ref, sr_r, seg), 4), round(track_rpm(syn, sr_s, seg), 4)]
    return out


def pair_err(v, scale):
    return abs(v[0] - v[1]) / scale


# Normalization scales: one "unit" of loss per this much error.
LOSS = {
    'band_bias': (1.0, 1.0), 'band_std': (1.0, 0.5), 'band_mae': (1.0, 0.25), 'mrstft': (1.0, 0.5), 'order_err': (1.0, 0.5),
    'width_db': (3.0, 0.5), 'cycle_var': (0.2, 0.5), 'hnr_db': (3.0, 0.5),
    'mod_slow': (0.1, 0.3), 'lvl_std_db': (1.5, 0.3), 'order_var': (1.5, 0.5),
}


def loss(m):
    total = 0.0
    for k, (scale, w) in LOSS.items():
        if k not in m:
            continue
        v = m[k]
        e = pair_err(v, scale) if isinstance(v, list) else v / scale
        total += w * e
    return total


def main():
    cmd = sys.argv[1]
    d = sys.argv[2]
    data = load_segments()
    res = {}
    for seg in data['SEGMENTS']:
        p = os.path.join(d, f"{seg['car']}-{seg['name']}.wav")
        if not os.path.exists(p):
            continue
        m = compare_segment(seg, p)
        m['loss'] = round(loss(m), 3)
        res[f"{seg['car']}-{seg['name']}"] = m
    if '--json' in sys.argv:
        with open(sys.argv[sys.argv.index('--json') + 1], 'w') as f:
            json.dump(res, f, indent=1)
    keys = ['band_mae', 'band_bias', 'band_std', 'mrstft', 'order_err', 'loss', 'cycle_var', 'hnr_db', 'width_db', 'order_var', 'mod_slow', 'lvl_std_db', 'rpm_dev']
    print('segment'.ljust(18) + ''.join(k[:10].rjust(16) for k in keys))
    for name, m in res.items():
        row = name.ljust(18)
        for k in keys:
            v = m.get(k)
            if v is None:
                row += '-'.rjust(16)
            elif isinstance(v, list):
                row += f"{v[0]:.3g}/{v[1]:.3g}".rjust(16)
            else:
                row += f"{v:.2f}".rjust(16)
        print(row)


if __name__ == '__main__':
    main()
