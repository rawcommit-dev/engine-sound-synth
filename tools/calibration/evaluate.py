"""Render all reference segments with several seeds and average the metrics.

    python evaluate.py <tag> [--seeds 42,7,1001] [--worklet path] [--params file.json]

Writes out/<tag>/summary.json and prints a table. Averaging over seeds is
needed: frame-wise metrics differ by ~1 dB between two seeds of the same synth.
"""
import json
import os
import subprocess
import sys

import numpy as np

import metrics as M

HERE = os.path.dirname(os.path.abspath(__file__))


def arg(name, default=None):
    return sys.argv[sys.argv.index('--' + name) + 1] if '--' + name in sys.argv else default


def evaluate(tag, seeds=(42, 7, 1001), worklet=None, params=None, quiet=False, cars=None):
    env = dict(os.environ)
    if worklet:
        env['WORKLET'] = worklet
    segs = M.load_segments()['SEGMENTS']
    runs = []
    for seed in seeds:
        d = os.path.join(HERE, 'out', tag, f'seed{seed}')
        cmd = ['node', 'render.cjs', 'segments', d, '--seed', str(seed)]
        if params:
            cmd += ['--params', params]
        if cars:
            cmd += ['--cars', cars]
        subprocess.run(cmd, cwd=HERE, env=env, check=True, capture_output=True)
        res = {}
        for seg in segs:
            if cars and seg['car'] not in cars.split(','):
                continue
            p = os.path.join(d, f"{seg['car']}-{seg['name']}.wav")
            m = M.compare_segment(seg, p)
            m['loss'] = M.loss(m)
            res[f"{seg['car']}-{seg['name']}"] = m
        runs.append(res)
    summary = {}
    for name in runs[0]:
        s = {}
        for k, v in runs[0][name].items():
            vals = [r[name][k] for r in runs]
            s[k] = np.mean(vals, 0).round(4).tolist()
        summary[name] = s
    with open(os.path.join(HERE, 'out', tag, 'summary.json'), 'w') as f:
        json.dump(summary, f, indent=1)
    if not quiet:
        print_table(summary)
    return summary


KEYS = ['band_mae', 'band_bias', 'band_std', 'mrstft', 'order_err', 'loss', 'cycle_var', 'order_var', 'width_db', 'hnr_db', 'mod_slow', 'lvl_std_db']


def print_table(summary, keys=KEYS):
    print('segment'.ljust(18) + ''.join(k[:11].rjust(13) for k in keys))
    for name, m in summary.items():
        row = name.ljust(18)
        for k in keys:
            v = m.get(k)
            row += ('-' if v is None else f"{v[0]:.2f}/{v[1]:.2f}" if isinstance(v, list) else f"{v:.2f}").rjust(13)
        print(row)
    tot = np.mean([m['loss'] for m in summary.values()])
    print('mean loss', round(float(tot), 3))


if __name__ == '__main__':
    seeds = [int(x) for x in arg('seeds', '42,7,1001').split(',')]
    evaluate(sys.argv[1], seeds, arg('worklet'), arg('params'), cars=arg('cars'))
