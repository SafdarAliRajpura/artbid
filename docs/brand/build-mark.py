"""Smooth + simplify the chosen brush mark, then write it into every asset that uses it.

Usage (from the repo root):
  python docs/brand/logo-generator.py <work>/concepts.json
  python docs/brand/build-mark.py <work>
"""
import json, re, math, sys
from pathlib import Path
L = sys.argv[1]
ROOT = Path(__file__).resolve().parents[2].as_posix()
C = json.load(open(f'{L}/concepts.json'))['brush']['paths']

def parse(d): return [tuple(map(float, m)) for m in re.findall(r'(-?[\d.]+) (-?[\d.]+)', d)]
def smooth(pts, passes=2):
    for _ in range(passes):  # moving average, ends pinned (keeps the tapered tips sharp)
        pts = [pts[0]] + [((pts[i-1][0] + 2*pts[i][0] + pts[i+1][0]) / 4, (pts[i-1][1] + 2*pts[i][1] + pts[i+1][1]) / 4) for i in range(1, len(pts)-1)] + [pts[-1]]
    return pts
def rdp(pts, eps):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]; Lh = math.hypot(x2-x1, y2-y1) or 1e-9
    dmax, idx = 0, 0
    for i in range(1, len(pts)-1):
        x, y = pts[i]; d = abs((y2-y1)*x - (x2-x1)*y + x2*y1 - y2*x1) / Lh
        if d > dmax: dmax, idx = d, i
    return rdp(pts[:idx+1], eps)[:-1] + rdp(pts[idx:], eps) if dmax > eps else [pts[0], pts[-1]]
def fmt(pts): return 'M' + ' '.join(f'{x:.1f} {y:.1f}' for x, y in pts) + 'Z'

ink, gold = [], None
for p in C:
    pts = parse(p['d']); h = len(pts) // 2
    sides = [rdp(smooth(pts[:h]), 0.04), rdp(smooth(pts[h:]), 0.04)]
    d = fmt(sides[0] + sides[1])
    if p['role'] == 'ink': ink.append(d)
    else: gold = d

# React component: swap the path constants
p = ROOT + '/client/src/components/brand/Logo.jsx'; s = open(p, encoding='utf-8').read()
s = re.sub(r"const STROKES = \[\n  '[^']*',\n  '[^']*',\n\];", "const STROKES = [\n  '" + ink[0] + "',\n  '" + ink[1] + "',\n];", s)
s = re.sub(r"const SWASH =\n  '[^']*';", "const SWASH =\n  '" + gold + "';", s)
open(p, 'w', encoding='utf-8', newline='\n').write(s)

inner = ''.join(f'<path d="{d}" fill="#f3eee3"/>' for d in ink) + f'<path d="{gold}" fill="#c9a24d"/>'
open(f'{L}/mark-inner.svg', 'w').write(inner)
fav = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0b0b0d"/><g transform="translate(32 32.6) scale(.84) translate(-32.5 -32.5)">{inner}</g></svg>\n'
open(ROOT + '/client/public/favicon.svg', 'w', encoding='utf-8', newline='\n').write(fav)

# boot loader: replace the mark group's paths
p = ROOT + '/client/index.html'; s = open(p, encoding='utf-8').read()
g = ''.join(f'<path class="bl-ink" d="{d}"/>' for d in ink) + f'<path class="bl-swash" d="{gold}"/>'
s = re.sub(r'(<g class="bl-word" transform="[^"]*">)(.*?)(</g>)', lambda m: m.group(1) + g + m.group(3), s, flags=re.S)
open(p, 'w', encoding='utf-8', newline='\n').write(s)
json.dump({'ink': ink, 'gold': gold}, open(f'{L}/mark-prod.json', 'w'))
print('mark bytes', sum(map(len, ink)) + len(gold))
