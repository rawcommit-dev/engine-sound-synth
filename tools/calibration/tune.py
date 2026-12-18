"""Optuna / CMA-ES calibration of selected parameters against reference segments.

    python tune.py <study> --space space.json --names lift [--cars mustang,ferrari,subaru]
                   [--trials 40] [--seeds 42,7] [--sampler tpe|cmaes] [--per-car]

space.json: {"engine.pumpPressure": [0.1, 1.0], ...}
Objective: mean metrics.loss over the chosen segments and seeds, plus a penalty
when band_bias exceeds the starting value by more than 0.2 dB (no regressions
of spectral balance for texture). Writes out/tune/<study>.json with the best
values per car (or shared) and the trial history.
"""
import json
import os
import subprocess
import sys
import concurrent.futures as cf

import numpy as np
import optuna

import metrics as M

HERE = os.path.dirname(os.path.abspath(__file__))


def arg(name, default=None):
    return sys.argv[sys.argv.index('--' + name) + 1] if '--' + name in sys.argv else default


SEGS = M.load_segments()['SEGMENTS']


def run(values_by_car, cars, names, seeds, tag):
    pfile = os.path.join(HERE, 'out', 'tune', tag + '.params.json')
    os.makedirs(os.path.dirname(pfile), exist_ok=True)
    with open(pfile, 'w') as f:
        json.dump(values_by_car, f)

    def one(seed):
        d = os.path.join(HERE, 'out', 'tune', tag, f'seed{seed}')
        subprocess.run(['node', 'render.cjs', 'segments', d, '--seed', str(seed), '--cars', ','.join(cars),
                        '--names', ','.join(names), '--params', pfile], cwd=HERE, check=True, capture_output=True)
        res = {}
        for seg in SEGS:
            if seg['car'] in cars and seg['name'] in names:
                m = M.compare_segment(seg, os.path.join(d, f"{seg['car']}-{seg['name']}.wav"))
                res[f"{seg['car']}-{seg['name']}"] = (M.loss(m), m['band_bias'])
        return res
    with cf.ThreadPoolExecutor(len(seeds)) as ex:
        rs = list(ex.map(one, seeds))
    out = {}
    for k in rs[0]:
        out[k] = (float(np.mean([r[k][0] for r in rs])), float(np.mean([r[k][1] for r in rs])))
    return out


def main():
    study_name = sys.argv[1]
    space = json.load(open(arg('space')))
    cars = arg('cars', 'mustang,ferrari,subaru').split(',')
    names = arg('names', 'lift').split(',')
    seeds = [int(x) for x in arg('seeds', '42,7').split(',')]
    trials = int(arg('trials', 40))
    per_car = '--per-car' in sys.argv
    groups = [[c] for c in cars] if per_car else [cars]
    result = {'space': space, 'groups': {}}
    for group in groups:
        gname = '+'.join(group)
        fixed = json.load(open(arg('fixed'))) if arg('fixed') else {}
        base = run({c: dict(fixed) for c in group}, group, names, seeds, f'{study_name}-{gname}-base')
        base_loss = np.mean([v[0] for v in base.values()])

        def objective(trial):
            vals = {k: trial.suggest_float(k, lo, hi) for k, (lo, hi) in space.items()}
            r = run({c: {**fixed, **vals} for c in group}, group, names, seeds, f'{study_name}-{gname}-t')
            loss = np.mean([v[0] for v in r.values()])
            pen = sum(max(0.0, r[k][1] - base[k][1] - 0.2) for k in r)
            trial.set_user_attr('detail', r)
            return loss + 2.0 * pen

        sampler = optuna.samplers.CmaEsSampler(seed=1) if arg('sampler') == 'cmaes' else optuna.samplers.TPESampler(seed=1)
        st = optuna.create_study(sampler=sampler)
        start = json.load(open(arg('start'))) if arg('start') else None
        if start and gname in start:
            start = start[gname]
        st.enqueue_trial({k: float(np.clip(start[k], *space[k])) for k in space} if start else
                         {k: (lo + hi) / 2 for k, (lo, hi) in space.items()})
        optuna.logging.set_verbosity(optuna.logging.WARNING)
        st.optimize(objective, n_trials=trials)
        result['groups'][gname] = {'base_loss': base_loss, 'base': base, 'best_value': st.best_value,
                                   'best_params': st.best_params, 'best_detail': st.best_trial.user_attrs['detail']}
        print(gname, 'base', round(base_loss, 3), '-> best', round(st.best_value, 3), st.best_params)
    with open(os.path.join(HERE, 'out', 'tune', study_name + '.json'), 'w') as f:
        json.dump(result, f, indent=1)


if __name__ == '__main__':
    main()
