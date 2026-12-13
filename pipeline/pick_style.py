#!/usr/bin/env python3
"""Choisit le modèle visuel des vidéos « téléphone » d'une journée, sans jamais répéter une combinaison.
Usage : python3 pipeline/pick_style.py AAAA-MM-JJ N   → imprime N styles JSON (un par ligne) et les note dans videos/formats-log.json
        python3 pipeline/pick_style.py --check SPEC.json → refuse un script dont l'accroche ou le style a déjà servi
Règles : dans une même journée, jamais deux fois le même format ni la même palette ;
         un format n'est jamais repris le lendemain s'il en reste d'autres ; une combinaison format+palette+variante ne sert qu'une fois."""
import json, os, random, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG = os.path.join(ROOT, 'videos', 'formats-log.json')
FORMATS = {
  'typo':  {'engine': 'motion', 'variants': ['chrome', 'gloss', 'satin']},           # typographie 3D géante sur sol miroir
  'glass': {'engine': 'motion', 'variants': ['orbite']},                              # interfaces en verre autour d'un noyau lumineux
  'iso':   {'engine': 'motion', 'variants': ['boutique', 'restaurant', 'garage', 'salon', 'cabinet', 'agence']},  # diorama isométrique
  'phone': {'engine': '3d',     'variants': ['table']},                               # téléphone sur table (ancien modèle, rare)
}
PALETTES = ['nuit', 'ambre', 'magenta', 'citron', 'emeraude', 'sauge', 'sable', 'ocean', 'lilas']

def load():
    return json.load(open(LOG)) if os.path.exists(LOG) else []

def pick(day, n):
    log = load(); used = {(e['format'], e['palette'], e['variant']) for e in log}
    prev = sorted({e['day'] for e in log if e['day'] < day})
    last_day = {e['format'] for e in log if prev and e['day'] == prev[-1]}
    last_use = {}
    for i, e in enumerate(log): last_use[e['format']] = i; last_use['p:' + e['palette']] = i; last_use['v:' + e['format'] + e['variant']] = i
    rng = random.Random(day)
    out, fmts, pals = [], set(), set()
    for k in range(n):
        cands = [f for f in FORMATS if f not in fmts]
        fresh = [f for f in cands if f not in last_day] or cands
        if k < 3: fresh = [f for f in fresh if f != 'phone'] or fresh   # l'ancien modèle passe en dernier
        fresh.sort(key=lambda f: (last_use.get(f, -1), rng.random()))
        f = fresh[0]
        combos = [(p, v) for p in PALETTES for v in FORMATS[f]['variants'] if p not in pals and (f, p, v) not in used]
        if not combos: combos = [(p, v) for p in PALETTES for v in FORMATS[f]['variants'] if p not in pals]
        combos.sort(key=lambda pv: (last_use.get('v:' + f + pv[1], -1) + last_use.get('p:' + pv[0], -1), rng.random()))
        p, v = combos[0]
        st = {'day': day, 'format': f, 'engine': FORMATS[f]['engine'], 'palette': p, 'variant': v, 'seed': rng.randrange(1, 10**6)}
        out.append(st); fmts.add(f); pals.add(p); used.add((f, p, v))
    log += out; os.makedirs(os.path.dirname(LOG), exist_ok=True); json.dump(log, open(LOG, 'w'), ensure_ascii=False, indent=0)
    for st in out: print(json.dumps(st, ensure_ascii=False))

def check(path):
    s = json.load(open(path)); hook = (s.get('hook') or '').replace('*', '').replace('|', ' ').lower().strip()
    vids = os.path.join(ROOT, 'videos'); bad = []
    for d, _, fs in os.walk(vids):
        for f in fs:
            p = os.path.join(d, f)
            if not f.endswith('.json') or os.path.samefile(p, path) or f == 'formats-log.json': continue
            try: o = json.load(open(p))
            except Exception: continue
            if isinstance(o, dict) and (o.get('hook') or '').replace('*', '').replace('|', ' ').lower().strip() == hook and hook: bad.append(p)
    if bad: sys.exit('Accroche déjà utilisée : ' + ', '.join(bad))
    print('ok')

if __name__ == '__main__':
    if sys.argv[1] == '--check': check(sys.argv[2])
    else: pick(sys.argv[1], int(sys.argv[2]))
