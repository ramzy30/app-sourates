"""Tajwid en couleurs. Usage : python3 -I scripts/tajwid.py CACHE [--check]
Source : quran-tajweed (cpfair, CC BY 4.0), établi d'après les moushafs « Coran Tajweed » de Dar al-Maarifah. CACHE/tj/a.json : output/tajweed.hafs.uthmani-pause-sajdah.json du dépôt.
Ses positions visent le texte Tanzil de 2017 : elles sont ramenées au texte actuel (uthmani.txt), chaque règle devant tomber sur une lettre possible.
Complété d'après la légende du moushaf « الموضح المفيد لأحكام التجويد » (photos fournies par l'utilisateur) : izhar, hams, ra sakina lourd, madd badal et ‘iwad, idgham de lettres identiques, arrêt en fin de verset ; l'allongement naturel n'y est pas marqué.
Écrit site/data/tj/N.json : {b : basmala, v : versets}, chacun une liste plate mot, début, fin, couleur."""
import json, os, re, sys, unicodedata as U
C, DATA = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
text = {}
for l in open(os.path.join(C, 'uthmani.txt'), encoding='utf-8-sig'):
    p = l.rstrip('\r\n').split('|', 2)
    if len(p) == 3: text[int(p[0]), int(p[1])] = p[2]
PAUSE, TN = '\u06d6\u06d7\u06d8\u06d9\u06da\u06db\u06dc\u06e9', '\u064b\u064c\u064d'
def then(t):  # lettres déjà présentes en 2017 : sans l'allongement sous l'alif suscrit, ni les signes de pause isolés, ni ۞
    return [i for i, c in enumerate(t) if not (c == '\u0640' and t[i+1:i+2] == '\u0670') and not (c == ' ' and t[i+1:i+2] and t[i+1] in PAUSE)
            and not (c in PAUSE and t[i-1] == ' ') and c != '\u06de' and not (c == ' ' and t[i-1] == '\u06de')]
def good(r, g, after):
    if not g: return False
    a = g[0]
    return {'hamzat_wasl': a == 'ٱ' and len(g) == 1, 'lam_shamsiyyah': a == 'ل' and after not in '\u064e\u064f\u0650\u0652', 'qalqalah': a in 'قطبجد' and g[1:] in ('', '\u0652', '\u0651'),
            'ghunnah': a in 'نم' and '\u0651' in g, 'iqlab': a in TN + 'ن\u06ed\u06e2' and 'ب' in g, 'silent': a in 'اوىيلٰ', 'madd_2': a in 'ٰۥۦۧۨاويى', 'madd_246': a in 'اويىٰۥۦۧ',
            'idghaam_mutajanisayn': a in 'دتذثبط', 'idghaam_mutaqaribayn': a in 'لق'}.get(r, a in 'ن' + TN if r in ('ikhfa', 'idghaam_ghunnah', 'idghaam_no_ghunnah') else a == 'م' if 'shafawi' in r else '\u0653' in g and a != '\u0653')
def place(t, rules):  # décalage le plus stable où chaque règle tombe juste
    m = then(t); s = ''.join(t[i] for i in m); O = range(-9, 10); best = {o: (3 * (o != 0), []) for o in O}
    for x in rules:
        new = {}
        for o in O:
            a, b = x['start'] + o, x['end'] + o
            ok = 0 <= a and b <= len(s) and good(x['rule'], s[a:b], s[b:b+1])
            cost, path = min(((best[p][0] + 3 * abs(p - o), best[p][1]) for p in O), key=lambda z: z[0])
            vague = ok and x['rule'] == 'madd_2' and s[a] in 'اويى'  # presque toujours un petit signe : ٰ ۥ ۦ
            new[o] = (cost + 50 * (not ok) + 7 * vague, path + [(a, b, ok)])
        best = new
    return [(x['rule'], m[a], m[b-1] + 1) if ok else None for x, (a, b, ok) in zip(rules, min(best.values(), key=lambda z: z[0])[1])]
# i : izhar ; h : hams ; r : ra lourd ; m : 2, 4 ou 5 temps
# s : muet ; g : nasalisation ; n : fusion sans nasalisation ; q : rebond ; 2, 4 (2, 4 ou 6), 5 (4 ou 5), 6 : allongements
CLS = {'hamzat_wasl': 's', 'lam_shamsiyyah': 's', 'silent': 's', 'ghunnah': 'g', 'ikhfa': 'g', 'ikhfa_shafawi': 'g', 'iqlab': 'g', 'idghaam_ghunnah': 'g', 'idghaam_shafawi': 'g',
       'idghaam_no_ghunnah': 'n', 'idghaam_mutajanisayn': 'n', 'idghaam_mutaqaribayn': 'n', 'qalqalah': 'q', 'madd_2': '2', 'madd_246': '4', 'madd_munfasil': 'm', 'madd_muttasil': '5', 'madd_6': '6'}
RANK = '65mgni4qrh2s'
HAMZA, OTHER = 'ءأإؤئ\u0654', set()
# فرق 26:63, يسر 89:4, ونذر sourate 54 : ra lourd ou léger selon les savants, sans couleur
def book(k, t):  # règles du livre, lues dans les signes du texte : (couleur, position)
    cl = []
    for i, c in enumerate(t):
        if c == ' ' or c in PAUSE or c == '\u06de' or t[i:i+2] == 'ـٰ': continue
        if cl and U.category(c) == 'Mn' and c != 'ٰ': cl[-1][1] += c
        else: cl.append([c, c, i, t.count(' ', 0, i)])
    out, last = [], len(cl) - 1
    vow = lambda j: next((v for v in '\u064e\u064f\u0650' if j >= 0 and v in cl[j][1]), '')
    # dernière lettre prononcée à l'arrêt : on passe la petite voyelle du pronom ه
    e = last - (cl[last][0] in 'ۥۦ')
    sm = [j for j in range(len(cl)) if cl[j][0] in 'ۥۦ']
    for j, (b, c, i, w) in enumerate(cl):
        nx = cl[j+1] if j < last else None; rest = nx and nx[0] == 'ٱ'
        bare = len(c) == 1; stop = j == e and not any(x in c for x in '\u064b')
        if j < last:
            if b in 'نم' and '\u0652' in c: out.append(('i', i))
            if any(x in c for x in TN) and '\u06e2' not in c and '\u06ed' not in c:
                n = next((cl[q] for q in range(j + 1, last + 1) if cl[q][3] > w), None)
                if n and n[0] in 'ءأإآهعحغخؤئ': out.append(('i', i))
        if b in 'فحثهشخصسكت' and ('\u0652' in c or stop): out.append(('h', i))
        if b == 'ر' and ('\u0652' in c or stop):
            q = j - 1; heavy = None
            if stop and '\u0652' not in c and '\u0651' not in c:
                if cl[q][0] in 'يى' and not vow(q): heavy = False
                elif cl[q][0] in 'اوٰ' and not vow(q): heavy = True
                elif '\u0652' in cl[q][1]: q -= 1
            if heavy is None:
                heavy = cl[q][0] == 'ٱ' or vow(q) in ('\u064e', '\u064f') or j < last and nx[0] in 'خصضغطقظ' and nx[3] == w and vow(j+1) != '\u0650'
            sk = ''.join(x[0] for x in cl[max(0, j-4):j+2])
            if heavy and ('كلفرق' in sk and k[0] == 26 or j == last and (sk.endswith('ذايسر') or sk.endswith('ىونذر') or sk.endswith('ونذر') and k[0] == 54)): heavy = False; OTHER.add(k)
            if heavy: out.append(('r', i))
        if j == last and b in 'اى' and '\u064b' in cl[j-1][1]: out.append(('2', i))
        if j == last and b == 'ء' and '\u064b' in c: out.append(('2', i))
        if j and any(x in cl[j-1][1] for x in HAMZA) and bare and not (rest and nx[3] > w) and not (nx and nx[3] == w and ('\u0652' in nx[1] or '\u0651' in nx[1])):
            if (b in 'اٰ', b in 'وۥ', b in 'يىۦ')[('\u064e', '\u064f', '\u0650').index(vow(j-1))] if vow(j-1) else False: out.append(('2', i))
        # lettre sans signe fondue dans la suivante (ن, م et lam de l'article : déjà dans la source)
        if bare and nx and b in 'بتثجحخدذرزسشصضطظعغفقكلهو':
            n = nx if b != 'و' else next((cl[q] for q in range(j + 1, last + 1) if cl[q][3] > w), None) if vow(j-1) == '\u064e' else None
            if b == 'ط' and n[0] == 'ت' and n[3] == w: out.append(('n', i))  # أحطت, بسطت, فرطت
            elif n and '\u0651' in n[1] and (b != 'ل' or n[3] > w) and (b != 'و' or n[0] == 'و'): out += [('n', i), ('n', n[2])]
    if e < last and cl[e][0] == 'ه': out.append(('-', cl[last][2]))  # à l'arrêt, pas d'allongement du pronom
    return out
def spans(k, rules, log=None):
    t = text[k]; col = {}
    start = [0]
    for i in range(1, len(t)): start.append(i if t[i] == ' ' or t[i-1] == ' ' or not U.combining(t[i]) and U.category(t[i]) != 'Mn' else start[-1])
    for x in rules:
        if x is None: sys.exit(f'{k} : règle non placée')
        r, a, b = x
        if r == 'madd_muttasil' and re.fullmatch('[وفأك]?\u064e?[هي]\u064eـ?', t[t.rfind(' ', 0, a)+1:a]) and t[a:a+1] in 'ـٰ': r = 'madd_munfasil'  # هَا et يَا attachés au mot suivant
        if r == 'madd_2' and not (t[a] in 'ۥۦ' and t[:a].rstrip('\u064e\u064f\u0650')[-1:] == 'ه' and t[a+1:a+2] in ' '): continue  # allongement naturel : non marqué
        for i in range(a, b):
            c = start[i]
            if t[c] != ' ' and (c not in col or RANK.index(CLS[r]) < RANK.index(col[c])): col[c] = CLS[r]
    for c, i in book(k, t):
        q = start[i]
        if c == '-': col.pop(q, None)
        elif q not in col or RANK.index(c) < RANK.index(col[q]): col[q] = c
    out, w, at = [], 0, 0
    words = t.split(' '); lead = []
    for word in words:
        i = at
        while i < at + len(word):
            c = col.get(start[i])
            j = i + 1
            while j < at + len(word) and col.get(start[j]) == c: j += 1
            if c: lead.append([w, i - at, j - at, c])
            i = j
        at += len(word) + 1; w += 1
    return words, lead
src = {(a['surah'], a['ayah']): sorted(a['annotations'], key=lambda x: (x['start'], x['end'])) for a in json.load(open(os.path.join(C, 'tj', 'a.json')))}
files, total = {}, 0
for n in range(1, 115):
    d = json.load(open(os.path.join(DATA, f'{n}.json'), encoding='utf-8')); res = {'v': []}
    for v, x in enumerate(d['verses'], 1):
        words, sp = spans((n, v), place(text[n, v], src[n, v])); total += len(src[n, v])
        cut = len(d['basmala'].split(' ')) if v == 1 and 'basmala' in d else 0
        if cut:  # la source ne colore la basmala que dans Al-Fatiha : mêmes mots, mêmes couleurs
            if words[1:cut] != text[1, 1].split(' ')[1:]: sys.exit(f'{n} basmala')
            res['b'] = [y for s in spans((1, 1), place(text[1, 1], src[1, 1]))[1] for y in s]
        # un signe isolé (pause, ۞) est réuni au mot voisin dans nos données : on suit le texte, pas le nombre de mots
        pos, flat = [], []
        for w, word in enumerate(x['ar']):
            for p, c in enumerate(word): pos.append((w, p, c))
            pos.append((w, len(word), ' '))
        pos.pop(); full = ' '.join(words[cut:])
        if ''.join(c for _, _, c in pos) != full: sys.exit(f'{n}:{v} texte différent')
        offs = [0]
        for word in words[cut:]: offs.append(offs[-1] + len(word) + 1)
        for w, a, b, c in sp:
            if w < cut: continue
            p, q = pos[offs[w - cut] + a], pos[offs[w - cut] + b - 1]
            flat += [p[0], p[1], q[1] + 1, c]
        res['v'].append(flat)
    files[f'{n}.json'] = json.dumps(res, ensure_ascii=False, separators=(',', ':'))
if '-v' in sys.argv: print('ra laissés sans couleur', sorted(OTHER))
root = os.path.join(DATA, 'tj')
if '--check' in sys.argv:
    bad = [f for f, x in files.items() if not os.path.exists(os.path.join(root, f)) or open(os.path.join(root, f), encoding='utf-8').read() != x]
    print('TAJWID OK' if not bad else f'différents : {bad[:5]}'); sys.exit(bool(bad))
os.makedirs(root, exist_ok=True)
for f, x in files.items(): open(os.path.join(root, f), 'w', encoding='utf-8').write(x)
print(total, 'règles placées,', round(sum(map(len, files.values())) / 1e6, 1), 'Mo')
