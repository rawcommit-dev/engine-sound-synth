"""A/B/C listening files and figures.

    python abc.py <beforeTag> <afterTag> [outDir]

For each car and segment (idle, accel, lift): A = reference excerpt,
B = render of <beforeTag>/seed42, C = render of <afterTag>/seed42. Each part is
mono, RMS-matched (-20 dBFS), with 20 ms fades and 0.5 s of silence between.
Also writes spectrograms (A/B/C side by side) and a texture-metric chart.
CC BY 3.0 reference excerpts: keep the attribution from docs/calibration.md.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

import metrics as M

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000
TARGET = 10 ** (-20 / 20)


def prep(x, sr):
    if sr != SR:
        from scipy.signal import resample_poly
        g = np.gcd(SR, sr)
        x = resample_poly(x, SR // g, sr // g)
    x = x / (np.sqrt(np.mean(x ** 2)) + 1e-12) * TARGET
    f = int(0.02 * SR)
    ramp = np.linspace(0, 1, f)
    x[:f] *= ramp; x[-f:] *= ramp[::-1]
    return np.clip(x, -1, 1)


def main():
    before, after = sys.argv[1], sys.argv[2]
    out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, 'out', 'abc')
    os.makedirs(out, exist_ok=True)
    segs = [s for s in M.load_segments()['SEGMENTS'] if s['name'] in ('idle', 'accel', 'lift')]
    gap = np.zeros(int(0.5 * SR))
    fig, axes = plt.subplots(len(segs), 3, figsize=(13, 2.1 * len(segs)), constrained_layout=True)
    for row, seg in enumerate(segs):
        name = f"{seg['car']}-{seg['name']}"
        ref, sr = M.read_ref(seg)
        b, sb = M.read_wav(os.path.join(HERE, 'out', before, 'seed42', name + '.wav'))
        c, sc = M.read_wav(os.path.join(HERE, 'out', after, 'seed42', name + '.wav'))
        parts = [prep(ref, sr), prep(b, sb), prep(c, sc)]
        sf.write(os.path.join(out, f'{name}-ABC.wav'), np.concatenate([parts[0], gap, parts[1], gap, parts[2]]), SR, subtype='PCM_16')
        for col, (x, title) in enumerate(zip(parts, ['A: recording', 'B: before', 'C: after'])):
            ax = axes[row, col]
            ax.specgram(x, NFFT=4096, Fs=SR, noverlap=3584, cmap='magma', vmin=-130, vmax=-40)
            ax.set_ylim(0, 1500)
            ax.set_title(f'{name}  {title}', fontsize=8)
            ax.tick_params(labelsize=7)
    fig.savefig(os.path.join(out, 'spectrograms.png'), dpi=110)

    # texture metrics: reference vs before vs after (seed-averaged summaries)
    sb = json.load(open(os.path.join(HERE, 'out', before, 'summary.json')))
    sa = json.load(open(os.path.join(HERE, 'out', after, 'summary.json')))
    keys = [('cycle_var', 'cycle-to-cycle variability'), ('order_var', 'order level variation, dB'),
            ('width_db', 'harmonic sidebands, dB'), ('band_std', 'band fluctuation, dB')]
    names = [f"{s['car']}-{s['name']}" for s in segs]
    fig, axes = plt.subplots(1, len(keys), figsize=(16, 4), constrained_layout=True)
    x = np.arange(len(names))
    for ax, (k, label) in zip(axes, keys):
        ax.bar(x - 0.27, [sb[n][k][0] for n in names], 0.27, label='recording', color='#444')
        ax.bar(x, [sb[n][k][1] for n in names], 0.27, label='before', color='#c77')
        ax.bar(x + 0.27, [sa[n][k][1] for n in names], 0.27, label='after', color='#3a8')
        ax.set_xticks(x); ax.set_xticklabels(names, rotation=60, fontsize=7); ax.set_title(label, fontsize=9)
    axes[0].legend(fontsize=7)
    fig.savefig(os.path.join(out, 'texture-metrics.png'), dpi=110)
    print('written to', out)


if __name__ == '__main__':
    main()
