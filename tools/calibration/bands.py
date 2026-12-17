"""Mean band levels (dB rel. total) of ref vs renders: python bands.py <segment> <dir> [<dir>...]"""
import sys, os, numpy as np, metrics as M
segs = {f"{s['car']}-{s['name']}": s for s in M.load_segments()['SEGMENTS']}
seg = segs[sys.argv[1]]
ref, sr = M.read_ref(seg)
print('band'.ljust(12) + ''.join(f"{lo}-{hi}".rjust(10) for lo, hi in zip(M.BANDS, M.BANDS[1:])))
print('ref'.ljust(12) + ''.join(f"{v:10.1f}" for v in M.db(M.band_power(ref, sr)).mean(0)))
for d in sys.argv[2:]:
    x, s2 = M.read_wav(os.path.join(d, sys.argv[1] + '.wav'))
    print(d[-12:].ljust(12) + ''.join(f"{v:10.1f}" for v in M.db(M.band_power(x, s2)).mean(0)))
