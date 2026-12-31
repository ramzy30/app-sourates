"""Repère dans le son les reprises du récitateur, non datées par quran-align, et écrit scripts/repeats.json.
Usage : supprimer repeats.json, lancer import.py, puis : python3 scripts/repeats.py CACHE (environ 3 Go lus, rien n'est conservé hors du cache)
Règle : un mot suivi d'une pause >= 300 ms puis de parole >= 500 ms est une reprise si le mot était déjà complet
(>= 80 % de sa durée attendue) ou si la pause dépasse 700 ms. Sinon c'est une consonne appuyée : on n'y touche pas."""
import json, os, pickle, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

C, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
R = {'alafasy': 'Alafasy_128kbps', 'basit': 'Abdul_Basit_Murattal_64kbps', 'husary': 'Husary_64kbps'}
D = {(s, n): v for s in range(1, 115) for n, v in enumerate(json.load(open(f'{HERE}/../site/data/{s}.json'))['verses'], 1)}
DUR = json.load(open(f'{HERE}/durations.json'))
STEP = 20
letters = lambda w: len(re.findall('[\u0621-\u064a\u0671\u0651]', w))


def envelope(folder, k):
    url = f'https://everyayah.com/data/{folder}/{k[0]:03d}{k[1]:03d}.mp3'
    mp3 = subprocess.run(['curl', '-sf', '--retry', '3', '-m', '90', url], capture_output=True, check=True).stdout
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], input=mp3, capture_output=True).stdout
    p = np.frombuffer(raw, np.int16).astype(np.float32)
    p = p[:len(p) // 160 * 160].reshape(-1, 160)
    return (20 * np.log10(np.sqrt((p ** 2).mean(1)) / 32768 + 1e-5)).astype(np.int8)


def envelopes(r, folder):
    path = f'{C}/env_{folder}.pkl'
    if os.path.exists(path): return pickle.load(open(path, 'rb'))
    cand = [k for k, v in D.items() if max(x[3] - x[2] for x in v['t'][r]) > 2500 or DUR[r][f'{k[0]}:{k[1]}'] - v['t'][r][-1][3] > 1200]
    with ThreadPoolExecutor(8) as ex: out = dict(zip(cand, ex.map(lambda k: envelope(folder, k), cand)))
    pickle.dump(out, open(path, 'wb')); return out


def voiced(loud):
    d = np.flatnonzero(np.diff(np.r_[0, loud.astype(np.int8), 0])); out = []
    for a, b in zip(d[::2], d[1::2]):
        if b - a < 4: continue
        if out and a - out[-1][1] < 300 // STEP: out[-1][1] = b
        else: out.append([a, b])
    return out


result = {}
for r, folder in R.items():
    pace = np.median([(u - t) / max(1, letters(v['ar'][a])) for v in D.values() for a, b, t, u in v['t'][r][:-1] if b - a == 1])
    found, tails = {}, 0
    for k, e in envelopes(r, folder).items():
        v, e = D[k], e.astype(float)
        loud = e >= np.percentile(e, 90) - 24
        for a, b, t, u in v['t'][r]:
            text, last = ''.join(v['ar'][a:b]), b == len(v['ar'])
            if not re.search('[\u064b-\u0650\u0652]', text): continue  # lettres isolées : leurs pauses sont normales
            lo, hi = t // STEP, len(e) if last else min(u // STEP, len(e))
            g = voiced(loud[lo:hi])
            if len(g) < 2: continue
            (x, y), z = g[0], g[1][0]
            if sum(q - p for p, q in g[1:]) * STEP >= 500 and ((y - x) * STEP >= 0.8 * pace * letters(text) or (z - y) * STEP >= 700):
                found.setdefault(f'{k[0]}:{k[1]}', {})[str(a)] = int(t + y * STEP + 60); tails += last
    result[r] = found
    print(r, len(found), 'versets avec reprise,', tails, 'en fin de verset')
json.dump(result, open(f'{HERE}/repeats.json', 'w'), separators=(',', ':'))
