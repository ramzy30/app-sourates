"""Vérifie les données publiées contre les sources. Usage : python3 -I scripts/test_data.py CACHE"""
import json, os, re, sys
C, D = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
src = {}
for l in open(os.path.join(C, 'uthmani.txt'), encoding='utf-8-sig'):
    p = l.rstrip('\r\n').split('|', 2)
    if len(p) == 3: src[int(p[0]), int(p[1])] = p[2]
R = {'alafasy', 'basit', 'husary'}
length = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'durations.json')))
err, verses, words, off = [], 0, 0, {r: 0 for r in R}
load = lambda f: json.load(open(os.path.join(D, f), encoding='utf-8'))
index = load('index.json')
juz = [[int(a), int(b)] for a, b in re.findall(r'<juz index="\d+" sura="(\d+)" aya="(\d+)"', open(os.path.join(C, 'meta.xml'), encoding='utf-8').read())]
if len(juz) != 30 or load('juz.json') != juz: err.append('juz différents de Tanzil')
if [i['n'] for i in index] != list(range(1, 115)) or not all(i['ar'] and i['ph'] and i['alt'] and i['fr'] for i in index): err.append('index')
for i in index:
    s = i['n']; d = load(f'{s}.json')
    fr = {int(v['aya']): v for v in json.load(open(os.path.join(C, f'fr{s}.json')))['result']}
    if ('basmala' in d) != (s not in (1, 9)): err.append(f'{s} basmala')
    if not len(d['verses']) == i['v'] == len(fr) == max(k[1] for k in src if k[0] == s): err.append(f'{s} nombre de versets')
    for n, v in enumerate(d['verses'], 1):
        k = f'{s}:{n}'; N = len(v['ar']); verses += 1; words += N
        full = (d['basmala'] + ' ' if n == 1 and 'basmala' in d else '') + ' '.join(v['ar'])
        if full != src[s, n]: err.append(k + ' arabe différent de Tanzil')
        if v['fr'] != fr[n]['translation'] or v.get('no', '').strip() != (fr[n].get('footnotes') or '').strip(): err.append(k + ' français différent de QuranEnc')
        if len(v['ph']) != N: err.append(k + ' phonétique')
        if not v['fr'].strip() or not all(w.strip() for w in v['ar'] + v['ph']): err.append(k + ' vide')
        if re.search(r'[<>A-Z\x00-\x1f]', ' '.join(v['ph'])): err.append(k + ' phonétique : signe parasite')
        if re.search('o(?![uû])', ' '.join(v['ph'])): err.append(k + ' phonétique : o isolé')
        for a, p in zip(v['ar'], v['ph']):
            if re.search('ل[\u0650\u0651]*ل[\u064e\u0651]{2}ه[\u064e-\u0650]?[^\u0621-\u064a]*$', a) and not re.search('llâh', p): err.append(k + ' phonétique : Allâh')
            if a.count('ع') + len(re.findall('(?<!^)ع[\u064b-\u0650]?\u0651', a)) != p.count('‘'): err.append(k + ' phonétique : ‘ayn')
        if set(v['t']) != R: err.append(k + ' récitateur')
        for r, seg in v['t'].items():
            if [x for a, b, *_ in seg for x in range(a, b)] != list(range(N)): err.append(f'{k} {r} mots')
            if seg[0][2] < 0 or any(t >= u for *_, t, u in seg) or any(y[2] < x[3] for x, y in zip(seg, seg[1:])): err.append(f'{k} {r} temps')
            if seg[-1][3] > length[r][k] + 120: err.append(f"{k} {r} dépasse l'audio ({seg[-1][3]} > {length[r][k]})")
            if any(b - a > 3 for a, b, *_ in seg) and r not in v.get('x', []): err.append(f'{k} {r} passage non daté non signalé')
        for r in v.get('x', []): off[r] += 1
if verses != 6236: err.append(f'{verses} versets')
print(f'{len(index)} sourates, {verses} versets, {words} mots ; versets sans boucle de mots : {off}')
print('OK' if not err else f'{len(err)} erreurs\n' + '\n'.join(err[:30])); sys.exit(bool(err))
