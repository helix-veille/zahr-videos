# Bande-son synthétisée (aucune musique commerciale) pour les vidéos longues ZAHR.
# Usage : python3 music.py sortie.wav durée '{"cuts":[...],"reveal":t,"end":t}'
# Avant « reveal » : nappe froide en ré mineur, tic-tac d'atelier. Montée, impact, puis nappe chaude (fa majeur) + pulsation.
import sys, json, wave
import numpy as np
out, D = sys.argv[1], float(sys.argv[2]); P = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
cuts = [c for c in P.get('cuts', []) if 0 < c < D]; rev = P.get('reveal', -1); end = P.get('end', -1)
if rev is None or rev < 0: rev = D * .3
if end is None or end < 0: end = D - 5
SR = 44100; N = int(SR * D); t = np.arange(N) / SR; rng = np.random.default_rng(11)
L = np.zeros(N); R = np.zeros(N)

def add(sig, at, pan=0.0, g=1.0):
    i = int(at * SR)
    if i < 0: sig = sig[-i:]; i = 0
    n = min(len(sig), N - i)
    if n <= 0: return
    L[i:i + n] += sig[:n] * g * (1 - max(pan, 0)); R[i:i + n] += sig[:n] * g * (1 + min(pan, 0))

def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    w = 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4); return np.fft.irfft(X * w, len(x))

def env(n, a, d):
    tt = np.arange(n) / SR; return np.minimum(tt / a, 1) * np.exp(-np.maximum(tt - a, 0) / d)

def pad(freqs, n, cutoff, bright=5):
    x = np.zeros(n); tt = np.arange(n) / SR
    for f in freqs:
        for det in (-.3, 0, .3):
            ph = 2 * np.pi * (f + det) * tt + rng.uniform(0, 6); x += sum(np.sin(ph * h) / h ** 1.3 for h in range(1, bright + 1))
    return band(x, 50, cutoff) / len(freqs)

def fade(n, a, b):
    i = np.arange(n) / SR; return np.minimum(i / a, 1) * np.minimum((n / SR - i) / b, 1)

# 1. nappe froide (ré mineur) jusqu'à la révélation
n1 = int(rev * SR) + int(.3 * SR)
if n1 > 0:
    p = pad([73.4, 110, 146.8, 174.6, 220], n1, 700, 4); p *= fade(n1, 1.5, .4) * (.8 + .2 * np.sin(2 * np.pi * .15 * np.arange(n1) / SR)); add(p, 0, 0, .06)
# tic-tac d'atelier (règle, crayon) pendant la maquette
tk = .3
while tk < rev - .4:
    n = int(.04 * SR); x = np.arange(n) / SR; f = rng.uniform(2200, 4200)
    add((np.sin(2 * np.pi * f * x) + .4 * np.sin(2 * np.pi * f * 1.5 * x)) * env(n, .0004, .01), tk, rng.uniform(-.6, .6), .07)
    tk += .5 if int(tk * 2) % 4 else .25
# 2. montée vers la révélation
nr = int(min(3.0, rev) * SR)
if nr > 0:
    x = band(rng.standard_normal(nr), 300, 9000) * (np.arange(nr) / nr) ** 3; add(x, rev - nr / SR, 0, .18)
    sw = np.sin(2 * np.pi * np.cumsum(80 + 400 * (np.arange(nr) / nr) ** 2) / SR) * (np.arange(nr) / nr) ** 2; add(sw, rev - nr / SR, 0, .06)

def hit(big=1.0):
    n = int(2.2 * SR); x = np.arange(n) / SR; f = 38 + 120 * np.exp(-x / .05)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / (.45 * big)); s += band(rng.standard_normal(n), 150, 6000) * np.exp(-x / .09) * .45; return s
add(hit(1.6), rev, 0, .55)
# 3. nappe chaude (fa majeur add9) + basse + pulsation 90 BPM
n2 = int((D - rev) * SR)
if n2 > 0:
    p2 = pad([87.3, 130.8, 174.6, 220, 261.6, 392], n2, 2400, 6); p2 *= fade(n2, .08, 2.0); add(p2, rev, 0, .085)
    tt = np.arange(n2) / SR; sub = np.sin(2 * np.pi * 43.65 * tt) * fade(n2, .05, 2.0); add(sub, rev, 0, .08)
    bt = 60 / 90 / 2; k = 0; tp = rev + bt * 2
    while tp < end - .1:
        n = int(.25 * SR); x = np.arange(n) / SR
        add(np.sin(2 * np.pi * 43.65 * (2 if k % 8 in (3, 7) else 1) * x + 2.2 * np.exp(-x / .02)) * env(n, .004, .1), tp, 0, .13 if k % 2 == 0 else .07)
        if k % 2 == 1:
            h = band(rng.standard_normal(int(.06 * SR)), 6000, 14000) * env(int(.06 * SR), .001, .015); add(h, tp, .25, .035)
        tp += bt; k += 1
    # arpège cristallin discret
    notes = [349.2, 440, 523.3, 659.3, 784, 659.3, 523.3, 440]; tp = rev + 1.0; k = 0
    while tp < D - 1.5:
        n = int(.9 * SR); x = np.arange(n) / SR; f = notes[k % len(notes)]
        add((np.sin(2 * np.pi * f * x) + .25 * np.sin(2 * np.pi * 2 * f * x)) * env(n, .003, .35), tp, .4 * np.sin(k), .028)
        tp += 60 / 90; k += 1

def whoosh(dur):
    n = int(dur * SR); x = rng.standard_normal(n); y = np.zeros(n); lp = 0.0
    for i in range(0, n):
        c = .004 + .45 * (i / n) ** 3; lp += c * (x[i] - lp); y[i] = lp
    return y * (np.arange(n) / n) ** 2
W = whoosh(.55)
for c in cuts:
    if abs(c - rev) < .2: continue
    add(W, c - len(W) / SR, -.25, .16); add(W, c - len(W) / SR, .25, .1)
    if c > rev: add(hit(.6), c, 0, .14)
# 4. fin : impact + accord tenu
add(hit(1.3), end, 0, .4)
ne = int((D - end) * SR)
if ne > 0: add(pad([87.3, 174.6, 261.6, 349.2, 440, 523.3], ne, 3200, 6) * fade(ne, .05, 1.8), end, 0, .06)
o = np.stack([L, R], 1); o *= np.minimum((N - np.arange(N)) / SR / 1.0, 1)[:, None]; o /= np.max(np.abs(o)) * 1.1
w = wave.open(out, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((o * 32767).astype('<i2').tobytes()); w.close()
print('ok', D)
