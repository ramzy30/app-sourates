"""Sépare les mots que les horodatages réunissent, en comparant le son au même passage chez un autre récitateur.
Usage : python3 scripts/splits.py CACHE [--test] (numpy, ffmpeg). Lancer import.py avec un splits.json vide d'abord.
Écrit scripts/splits.json : parts { récitateur: { "s:v": { mot: [[début, fin], …] } } } et twice { récitateur: { "s:v": [[mot, début, fin]] } }, lu par import.py. --test : erreur mesurée sur des mots déjà datés."""
import concurrent.futures as cf, json, os, random, subprocess, sys
import numpy as np

CACHE = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__))
DIR = {'alafasy': 'Alafasy_128kbps', 'basit': 'Abdul_Basit_Murattal_64kbps', 'husary': 'Husary_64kbps'}
HOP = 10  # ms

def sound(r, s, n):
    path = os.path.join(CACHE, 'mp3', DIR[r], f'{s:03}{n:03}.mp3')
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        subprocess.run(['curl', '-sfL', '--retry', '3', '-m', '60', '-o', path, f'https://everyayah.com/data/{DIR[r]}/{s:03}{n:03}.mp3'], check=True)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16) / 32768

mel = lambda f: 2595 * np.log10(1 + f / 700)
edges = 700 * (10 ** (np.linspace(mel(80), mel(7600), 28) / 2595) - 1); F = np.linspace(0, 8000, 257)
BANK = np.array([np.clip(np.minimum((F - a) / (b - a), (c - F) / (c - b)), 0, None) for a, b, c in zip(edges, edges[1:], edges[2:])])
DCT = np.cos(np.pi / 26 * (np.arange(26) + .5)[None] * np.arange(13)[:, None])
def features(x):
    x = np.append(x[0], x[1:] - .97 * x[:-1]); x = np.pad(x, 200)
    w = np.lib.stride_tricks.sliding_window_view(x, 400)[::16 * HOP] * np.hamming(400)
    c = np.log(np.abs(np.fft.rfft(w, 512)) ** 2 @ BANK.T + 1e-8) @ DCT.T
    c = (c - c.mean(0)) / (c.std(0) + 1e-6); c[:, 0] *= .7
    d = np.gradient(c, axis=0) * 2
    return np.hstack([c, d])

def warp(A, B, cuts, lo):
    """A : passage à découper, B : référence, cuts : limites dans B (trames). lo : fin libre à partir de cette trame (None : fin imposée)."""
    cost = np.sqrt(np.maximum((A ** 2).sum(1)[:, None] + (B ** 2).sum(1)[None] - 2 * A @ B.T, 0))
    n, m = cost.shape; D = np.full(m, np.inf); D[0] = cost[0, 0]; back = np.zeros((n, m), np.int8); last = [D[-1]]
    for i in range(1, n):
        prev = np.stack([np.concatenate([np.full(k, np.inf), D[:m - k]]) for k in range(5)])
        k = prev.argmin(0); D = prev[k, np.arange(m)] + cost[i]; back[i] = k; last.append(D[-1])
    end = n - 1
    if lo is not None:
        score = np.array(last) / np.arange(1, n + 1); end = lo + int(score[lo:].argmin())
    if not np.isfinite(last[end]): return None
    j, at = m - 1, np.zeros(end + 1, int)
    for i in range(end, -1, -1): at[i] = j; j -= int(back[i, j])
    return [int(np.searchsorted(at, c)) for c in cuts], end, last[end] / (end + 1)

def solve(data, feats, r, s, n, a, b, t, u):
    """Limites (ms) des mots a à b-1 dans [t, u] chez r. Rend (coût, limites, fin, référence) pour chaque référence utilisable."""
    out = []
    mine = {x[0]: x for x in data[s][n - 1]['t'][r] if x[1] - x[0] == 1}
    for q in DIR:
        v = data[s][n - 1]
        if q == r or q in v.get('x', []): continue
        ref = {x[0]: x for x in v['t'][q] if x[1] - x[0] == 1}
        if not all(w in ref for w in range(a, b)) or any(ref[w + 1][2] - ref[w][3] > 400 for w in range(a, b - 1)): continue
        both = [w for w in mine if w in ref and not a <= w < b and ref[w][3] - ref[w][2] > 150]
        pace = float(np.median([(mine[w][3] - mine[w][2]) / (ref[w][3] - ref[w][2]) for w in both])) if len(both) > 2 else 1
        t0, t1 = ref[a][2], ref[b - 1][3]; want = (t1 - t0) * pace
        B = feats(q, s, n)[t0 // HOP:t1 // HOP]; A = feats(r, s, n)[t // HOP:u // HOP]
        if len(A) < 10 or len(B) < 10: continue
        loose = (u - t) > 1.5 * want and (u - t) - want > 1000
        res = warp(A, B, [(ref[w][2] - t0) // HOP for w in range(a + 1, b)], int(.6 * want) // HOP if loose else None)
        if res: out.append((res[2], [t + c * HOP for c in res[0]], t + res[1] * HOP if loose else u, q))
    return sorted(out)

def again(data, feats, r, s, n, w, t, u):
    """Le mot w est-il dit une première fois dans [t, u], avant d'être repris ? Oui si c'est le plus ressemblant chez chaque autre récitateur."""
    v = data[s][n - 1]; A = feats(r, s, n)[t // HOP:u // HOP]
    if len(A) < 40: return None
    loud = np.array([np.sqrt((x ** 2).mean()) for x in np.array_split(sound(r, s, n)[t * 16:u * 16], len(A))]); A = A[:np.flatnonzero(loud > .02 * 0.5)[-1] + 1] if (loud > .01).any() else A[:0]
    if len(A) < 40: return None
    votes = []
    for q in DIR:
        ref = {x[0]: x for x in v['t'][q] if x[1] - x[0] == 1}
        if q == r or q in v.get('x', []) or w not in ref: continue
        c = [(got[2], k) for k in range(w - 4, w + 5) if k in ref and (got := warp(A, feats(q, s, n)[ref[k][2] // HOP:ref[k][3] // HOP], [], None))]
        votes.append(bool(c) and min(c)[1] == w)
    return [w, t, t + len(A) * HOP] if votes and all(votes) else None

def main():
    data = {s: json.load(open(os.path.join(HERE, '..', 'site', 'data', f'{s}.json')))['verses'] for s in range(1, 115)}
    jobs = [(r, s, n, x) for s in data for n, v in enumerate(data[s], 1) for r in DIR if r not in v.get('x', []) for x in v['t'][r] if 1 < x[1] - x[0] <= 3]
    verses = sorted({(r, s, n) for r, s, n, _ in jobs})
    need = sorted({(q, s, n) for _, s, n in verses for q in DIR})
    print(len(jobs), 'groupes', len(verses), 'versets')
    store = {}
    with cf.ThreadPoolExecutor(8) as ex:
        for k, f in zip(need, ex.map(lambda k: features(sound(*k)).astype(np.float32), need)): store[k] = f
    feats = lambda *k: store[k]
    if '--test' in sys.argv:
        random.seed(1); err = {r: [] for r in DIR}; agree = []
        for r, s, n in verses:
            t = [x for x in data[s][n - 1]['t'][r]]
            pairs = [(x, y) for x, y in zip(t, t[1:]) if x[1] - x[0] == y[1] - y[0] == 1 and y[2] - x[3] < 50 and min(x[3] - x[2], y[3] - y[2]) > 200]
            for x, y in random.sample(pairs, min(3, len(pairs))):
                got = solve(data, feats, r, s, n, x[0], y[1], x[2], y[3])
                if got:
                    e = abs(got[0][1][0] - y[2]); err[r].append(e)
                    if len(got) > 1: agree.append((abs(got[0][1][0] - got[1][1][0]) <= 200, e))
        for r, e in err.items(): print(r, len(e), 'essais, erreur médiane', int(np.median(e)), 'ms, 90 % sous', int(np.percentile(e, 90)), 'ms, au-delà de 400 ms :', round(100 * np.mean(np.array(e) > 400), 1), '%')
        for g in (True, False): z = [e for a, e in agree if a == g]; print('références d’accord' if g else 'en désaccord', len(z), 'médiane', int(np.median(z)), '90 %', int(np.percentile(z, 90)))
        return
    out, skipped, twice = {}, [], {}
    for r, s, n, (a, b, t, u) in jobs:
        got = solve(data, feats, r, s, n, a, b, t, u)
        cuts = got and [t, *got[0][1], got[0][2]]
        if not got or any(y - x < 80 for x, y in zip(cuts, cuts[1:])) or (len(got) > 1 and max(abs(p - q) for p, q in zip(got[0][1], got[1][1])) > 200):
            skipped.append(f'{r} {s}:{n}'); continue
        out.setdefault(r, {}).setdefault(f'{s}:{n}', {})[str(a)] = [[x, y] for x, y in zip(cuts, cuts[1:])]
    for r in out:
        for k, groups in out[r].items():
            s, n = map(int, k.split(':'))
            for a, parts in groups.items():
                b, end = int(a) + len(parts), parts[-1][1]
                nxt = next((x for x in data[s][n - 1]['t'][r] if x[0] == b), None)
                if nxt and nxt[2] - end > 700 and (hit := again(data, feats, r, s, n, b, end, nxt[2])): twice.setdefault(r, {}).setdefault(k, []).append(hit)
    out = {'parts': out, 'twice': twice}; print('mots dits deux fois :', twice)
    json.dump(out, open(os.path.join(HERE, 'splits.json'), 'w'), separators=(',', ':'))
    print({r: sum(map(len, x.values())) for r, x in out['parts'].items()}, 'non séparés :', len(skipped), skipped[:12])
main()
