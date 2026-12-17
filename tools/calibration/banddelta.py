"""Seed-averaged band deviation from reference: python banddelta.py seg1,seg2 tag1 tag2 ..."""
import sys, numpy as np, metrics as M
segs={f"{s['car']}-{s['name']}":s for s in M.load_segments()['SEGMENTS']}
for name in sys.argv[1].split(','):
  seg=segs[name]; r,sr=M.read_ref(seg); ref=M.db(M.band_power(r,sr)).mean(0)
  print(name)
  for tag in sys.argv[2:]:
    v=np.mean([M.db(M.band_power(*M.read_wav(f'out/{tag}/seed{s}/{name}.wav'))).mean(0) for s in (42,7,1001)],0)
    print('  %-5s'%tag, np.round(v-ref,1), 'bias', round(float(np.mean(abs(v-ref))),2))
