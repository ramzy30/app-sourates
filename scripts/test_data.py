"""Verifie les donnees publiees contre la source. Usage : python3 -I scripts/test_data.py CACHE SOURATE..."""
import json, os, sys
src = {}
for l in open(os.path.join(sys.argv[1], 'uthmani.txt'), encoding='utf-8-sig'):
    p = l.rstrip('\r\n').split('|', 2)
    if len(p) == 3: src[int(p[0]), int(p[1])] = p[2]
err = []
for s in map(int, sys.argv[2:]):
    d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data', f'{s}.json'), encoding='utf-8'))
    if [v['n'] for v in d['verses']] != [k[1] for k in src if k[0] == s]: err.append(f'{s} versets')
    for v in d['verses']:
        k = f"{s}:{v['n']}"
        if ' '.join(v['ar']) != src[s, v['n']]: err.append(k + ' arabe different de Tanzil')
        if len(v['ar']) != len(v['ph']): err.append(k + ' phonetique')
        if not v['fr'].strip() or not all(w.strip() for w in v['ar'] + v['ph']): err.append(k + ' vide')
        for r, seg in v['t'].items():
            if [i for a, b, *_ in seg for i in range(a, b)] != list(range(len(v['ar']))): err.append(f'{k} {r} mots')
            if any(x[3] <= x[2] for x in seg) or any(y[2] < x[3] for x, y in zip(seg, seg[1:])): err.append(f'{k} {r} temps')
print('OK' if not err else '\n'.join(err)); sys.exit(bool(err))
