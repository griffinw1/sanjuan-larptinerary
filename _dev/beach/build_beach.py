#!/usr/bin/env python3
"""Build media/house3d/beach3d.json: the street from the house to the beach and the beach itself.

Usage:  python3 _dev/beach/build_beach.py

Inputs (gitignored, in _loop/beach/, re-fetch with the notes in _loop/BEACH3D.md):
  osm.json          Overpass dump (buildings, roads, trees, lamps, park, beach), (c) OpenStreetMap contributors
  grid15.json       Google 3D tile heights on a 1.5 m grid (sampled through Cesium, _loop/measure.html)
  ortho.png + meta  near-top-down render of the tiles at 0.25 m/px, used ONLY to sample colours and the sand/water line

Output: everything in the house frame (u = across the facade W->E, v = front->back ~ north), metres, y relative to the
ground at the house. Nothing from the imagery is shipped as pixels: only median colours, heights and outlines.
"""
import json, math, os, random
import numpy as np
from PIL import Image
from scipy import ndimage
from common import ROOT, SRC, ll2en, en2uv, uv2en, load, G0

OUT = os.path.join(ROOT, 'media', 'house3d', 'beach3d.json')
osm = load('osm.json')['elements']
g = load('grid15.json'); meta = load('ortho_meta.json')
IM = np.asarray(Image.open(os.path.join(SRC, 'ortho.png')).convert('RGB')).astype(np.int32)

# ---------------- heights ----------------
DSM = np.array(g['h'], dtype=float).reshape(g['rows'], g['cols']) - G0          # rows: n from y1 down
STEP, X0, Y1 = g['step'], g['x0'], g['y1']
DTM = ndimage.minimum_filter(DSM, size=13)                                       # ~19 m window reaches the ground between houses
DTM = ndimage.uniform_filter(DTM, size=9)
def samp(A, e, n):
    c = (e - X0) / STEP; r = (Y1 - n) / STEP
    c0, r0 = int(math.floor(c)), int(math.floor(r))
    if c0 < 0 or r0 < 0 or c0 + 1 >= A.shape[1] or r0 + 1 >= A.shape[0]: return None
    fc, fr = c - c0, r - r0
    return (A[r0, c0] * (1 - fc) * (1 - fr) + A[r0, c0 + 1] * fc * (1 - fr) + A[r0 + 1, c0] * (1 - fc) * fr + A[r0 + 1, c0 + 1] * fc * fr)
def dsm(e, n): return samp(DSM, e, n)
def dtm(e, n):
    v = samp(DTM, e, n); return 0.0 if v is None else v

# ---------------- ortho colours ----------------
def px(e, n):
    x, y = int((e - meta['e0']) / meta['mpp']), int((meta['n0'] - n) / meta['mpp'])
    if 0 <= x < IM.shape[1] and 0 <= y < IM.shape[0]: return IM[y, x]
    return None
def hexc(c): return '#%02X%02X%02X' % tuple(int(max(0, min(255, x))) for x in c)
def pip(x, y, ring):
    ins = False; j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]; xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi: ins = not ins
        j = i
    return ins
def median_in(ring, step=0.75, shrink=0.0, keep=None):
    xs = [p[0] for p in ring]; ys = [p[1] for p in ring]; cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
    r2 = [(cx + (x - cx) * (1 - shrink), cy + (y - cy) * (1 - shrink)) for x, y in ring]
    out = []
    e = min(xs)
    while e <= max(xs):
        n = min(ys)
        while n <= max(ys):
            if pip(e, n, r2):
                p = px(e, n)
                if p is not None and (keep is None or keep(p)): out.append(p)
            n += step
        e += step
    if not out: return None
    return np.median(np.array(out), axis=0)
def rnd(x, k=1): return round(x, k)
def uvr(e, n, k=1): u, v = en2uv(e, n); return [rnd(u, k), rnd(v, k)]
def area(ring): return 0.5 * abs(sum(ring[i][0] * ring[i - 1][1] - ring[i - 1][0] * ring[i][1] for i in range(len(ring))))
def geom(el): return [ll2en(p['lon'], p['lat']) for p in el.get('geometry', [])]

E_MIN, E_MAX, N_MIN, N_MAX = -255, 100, -45, 560
def inbox(pts): return any(E_MIN < e < E_MAX and N_MIN < n < N_MAX for e, n in pts)
HOUSE_EN = uv2en(0.0, 1.0)

# ---------------- shoreline + sand band (colour classification of the ortho) ----------------
def is_water(p): return p is not None and int(p[1]) - int(p[0]) > 12
def is_sand(p): return p is not None and p[0] > 150 and p[0] >= p[2] + 12 and p[1] > 135
shore, sandS = [], []
for e in range(-254, 100, 4):
    n0 = None
    for k in range(0, 160):                      # from the coast road north: first run of 3 m water after sand
        n = 300 + k * 0.5
        if all(is_water(px(e, n + j * 0.5)) for j in range(6)): n0 = n; break
    if n0 is None: continue
    s = n0
    while s > n0 - 70 and (is_sand(px(e, s - 0.5)) or is_sand(px(e, s - 1.5)) or is_sand(px(e, s - 2.5))): s -= 0.5
    shore.append((e, n0)); sandS.append((e, s))
def smooth(pts, k=2):
    ys = [p[1] for p in pts]; out = []
    for i, p in enumerate(pts):
        w = ys[max(0, i - k): i + k + 1]; out.append((p[0], sorted(w)[len(w) // 2]))
    return out
shore = smooth(smooth(shore)); sandS = smooth(smooth(sandS, 3))
SEA = float(np.median([dsm(e, n) for e in range(-240, 90, 6) for n in range(470, 535, 6) if dsm(e, n) is not None]))
def shore_n(e):
    if e <= shore[0][0]: return shore[0][1]
    for (e0, n0), (e1, n1) in zip(shore, shore[1:]):
        if e0 <= e <= e1: return n0 + (n1 - n0) * (e - e0) / (e1 - e0)
    return shore[-1][1]

# ---------------- terrain (6 m grid in the house frame) ----------------
TU0, TU1, TV0, TV1, TD = -262.0, 104.0, -48.0, 570.0, 6.0
NU, NV = int((TU1 - TU0) / TD) + 1, int((TV1 - TV0) / TD) + 1
terr = []
for j in range(NV):
    for i in range(NU):
        u, v = TU0 + i * TD, TV0 + j * TD; e, n = uv2en(u, v)
        sn = shore_n(e)
        if n > sn:                               # under water: slope down from the shoreline, ~1:12 (guess)
            h = SEA - min(4.0, (n - sn) / 12.0)
        else:
            h = dtm(e, n)
            if n > sn - 25: t = (n - (sn - 25)) / 25.0; h = h * (1 - t) + (SEA + 0.05) * t   # sand runs down to the water
            if math.hypot(u, v) < 30: h *= max(0.0, (math.hypot(u, v) - 18) / 12.0)     # the house model sits at 0
        terr.append(int(round(h * 100)))

# ---------------- buildings ----------------
blds = []
for el in osm:
    t = el.get('tags', {})
    if el['type'] != 'way' or 'building' not in t: continue
    ring = geom(el)
    if len(ring) < 4 or not inbox(ring): continue
    ring = ring[:-1] if ring[0] == ring[-1] else ring
    if pip(HOUSE_EN[0], HOUSE_EN[1], ring): continue          # our house is the detailed model
    cx, cy = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
    inside = []
    xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
    for e in np.arange(min(xs), max(xs), 0.75):
        for n in np.arange(min(ys), max(ys), 0.75):
            if pip(e, n, ring):
                h = dsm(e, n)
                if h is not None: inside.append(h - dtm(e, n))
    src = 'm'
    if len(inside) >= 4: h = float(np.percentile(inside, 80))
    elif 'height' in t: h, src = float(t['height']), 'o'
    elif 'building:levels' in t: h, src = 3.1 * float(t['building:levels']), 'o'
    else: h, src = 4.0, 'g'
    h = max(2.6, min(40.0, h))
    rc = median_in(ring, shrink=0.25)
    roof = hexc(rc) if rc is not None else '#D8D4CC'
    blds.append([rnd(h, 1), roof, [c for p in ring for c in uvr(*p)], src])

# ---------------- roads, paths and areas ----------------
W = {'primary': (9.5, 2.0), 'secondary': (9.0, 2.0), 'tertiary': (8.5, 1.8), 'residential': (7.5, 1.8), 'unclassified': (7.0, 1.6),
     'living_street': (6.0, 1.2), 'service': (4.5, 0), 'pedestrian': (4.0, 0), 'footway': (1.8, 0), 'path': (1.5, 0), 'steps': (2.5, 0), 'cycleway': (2.0, 0), 'track': (3.0, 0)}
roads = []
for el in osm:
    t = el.get('tags', {}); hw = t.get('highway')
    if el['type'] != 'way' or hw not in W: continue
    pts = geom(el)
    if not inbox(pts): continue
    w, sw = W[hw]
    if t.get('width'):
        try: w = float(t['width'])
        except ValueError: pass
    kind = 'car' if sw or hw == 'service' else 'foot'
    roads.append([kind, w, sw, [c for p in pts for c in uvr(*p)], t.get('name', '')])

def cls_of(t):
    if t.get('natural') == 'beach': return None             # drawn from the measured sand band instead
    if t.get('leisure') == 'track': return 'track'
    if t.get('leisure') == 'pitch':
        sp = t.get('sport', '')
        if sp == 'tennis': return 'court'
        if sp == 'baseball': return 'grass'
        return 'hardcourt'
    if t.get('leisure') == 'swimming_pool': return 'pool'
    if t.get('amenity') == 'parking': return 'parking'
    if t.get('landuse') == 'grass' or t.get('leisure') == 'park': return 'grass'
    if t.get('natural') == 'wood': return 'grass'
    if t.get('highway') == 'pedestrian' and t.get('area') == 'yes': return 'plaza'
    return None
ORDER = ['grass', 'parking', 'plaza', 'hardcourt', 'track', 'court', 'pool']
areas = []
samples = {k: [] for k in ORDER}
for el in osm:
    t = el.get('tags', {})
    if el['type'] != 'way' or 'building' in t: continue
    k = cls_of(t)
    if not k: continue
    ring = geom(el)
    if len(ring) < 4 or ring[0] != ring[-1] or not inbox(ring): continue
    keep = {'grass': lambda p: int(p[1]) > int(p[0]) + 4 and sum(int(x) for x in p) > 300,
            'pool': lambda p: int(p[2]) > int(p[0]) + 25, 'court': None, 'hardcourt': None, 'parking': None, 'plaza': None,
            'track': lambda p: int(p[0]) > int(p[1]) + 25}[k]
    c = median_in(ring, step=1.5 if k != 'track' else 0.75, shrink=0.2 if k != 'track' else 0.0, keep=keep)
    if c is not None: samples[k].append((area(ring), c))
    areas.append([ORDER.index(k), k, [c2 for p in ring[:-1] for c2 in uvr(*p)], hexc(c) if c is not None and k in ('court', 'pool', 'hardcourt', 'track') else None])
areas.sort(key=lambda a: a[0])
areas = [a[1:] for a in areas]

# colour classes: area-weighted medians from the ortho
def wmed(lst, fb):
    if not lst: return fb
    lst = sorted(lst, key=lambda x: -x[0])[:12]
    return hexc(np.median(np.array([c for _, c in lst]), axis=0))
road_px = []; walk_px = []
for el in osm:
    t = el.get('tags', {})
    if t.get('highway') in ('primary', 'residential', 'tertiary') and el['type'] == 'way':
        pts = geom(el)
        for (e0, n0), (e1, n1) in zip(pts, pts[1:]):
            for f in (0.25, 0.5, 0.75):
                p = px(e0 + (e1 - e0) * f, n0 + (n1 - n0) * f)
                if p is not None and abs(int(p[0]) - int(p[2])) < 20 and p[0] < 150: road_px.append(p)
sand_px = [px(e, s + 0.35 * (n - s)) for (e, n), (_, s) in zip(shore, sandS) if is_sand(px(e, s + 0.35 * (n - s)))]
COLS = {
    'asphalt': hexc(np.median(np.array(road_px), axis=0)) if road_px else '#6B6E70',
    'sidewalk': '#C9C3B8', 'curb': '#E1DCD2', 'ground': '#BDB3A0',
    'grass': wmed(samples['grass'], '#7E9A4E'), 'parking': wmed(samples['parking'], '#77797B'),
    'plaza': wmed(samples['plaza'], '#C8BBA8'), 'track': wmed(samples['track'], '#8E4A3E'),
    'court': wmed(samples['court'], '#3F7F5F'), 'hardcourt': wmed(samples['hardcourt'], '#6A8C7C'),
    'pool': wmed(samples['pool'], '#4FA9D6'),
    'sand': hexc(np.median(np.array(sand_px), axis=0)) if sand_px else '#DCC9AC',
}
# wet sand right at the water, sampled 1.5 m landward of the line
wet = [px(e, n - 3.5) for e, n in shore]; wet = [p for p in wet if p is not None]
COLS['wetsand'] = hexc(np.median(np.array(wet), axis=0)) if wet else '#B9A88F'
deep = [px(e, n) for e in range(-240, 90, 10) for n in range(470, 540, 10)]
COLS['sea'] = hexc(np.median(np.array([p for p in deep if p is not None]), axis=0))
mid = [px(e, shore_n(e) + 30) for e in range(-240, 90, 10)]
COLS['shallow'] = hexc(np.median(np.array([p for p in mid if p is not None]), axis=0))

# ---------------- trees + palms ----------------
trees = []
def add_tree(e, n, palm, src):
    for t in trees:
        if math.hypot(t[0] - e, t[1] - n) < 2.5: return
    top = dsm(e, n); gnd = dtm(e, n)
    h = (top - gnd) if top is not None else 6.0
    if palm: h = max(5.0, min(14.0, h))
    else: h = max(3.0, min(16.0, h))
    trees.append([e, n, h, palm, src])
for el in osm:
    t = el.get('tags', {})
    if el['type'] == 'node' and t.get('natural') == 'tree':
        e, n = ll2en(el['lon'], el['lat'])
        if E_MIN < e < E_MAX and N_MIN < n < N_MAX:
            add_tree(e, n, n > shore_n(e) - 45 and e < 20, 'o')
# palms on and behind the beach: DSM peaks >= 4 m in the sand band and 20 m behind it
for (e, n1), (_, s) in zip(shore, sandS):
    pass
peaks = ndimage.maximum_filter(DSM, size=5)
for r in range(DSM.shape[0]):
    n = Y1 - r * STEP
    for c in range(DSM.shape[1]):
        e = X0 + c * STEP
        if n < 300 or n > shore_n(e) - 2: continue
        if DSM[r, c] == peaks[r, c] and DSM[r, c] - dtm(e, n) >= 4.0:
            p = px(e, n)
            if p is not None and int(p[1]) >= int(p[2]):                     # greenish/brown crown, not a white roof
                if not any(pip(e, n, [uv2en(b[2][i], b[2][i + 1]) for i in range(0, len(b[2]), 2)]) for b in blds if abs(b[2][0] - en2uv(e, n)[0]) < 40 and abs(b[2][1] - en2uv(e, n)[1]) < 40):
                    add_tree(e, n, True, 'm')
tree_out = [[*uvr(e, n), rnd(h, 1), 1 if palm else 0] for e, n, h, palm, src in trees]

lamps = []
for el in osm:
    t = el.get('tags', {})
    if el['type'] == 'node' and t.get('highway') == 'street_lamp':
        e, n = ll2en(el['lon'], el['lat'])
        if E_MIN < e < E_MAX and N_MIN < n < N_MAX: lamps.append(uvr(e, n))

# ---------------- the walk: house gate -> Calle Loíza -> Av. Las Américas -> the beach -> the water ----------------
def way(i): return next(e for e in osm if e['type'] == 'way' and e['id'] == i)
las = [en2uv(*p) for p in geom(way(339160430))][::-1] + [en2uv(*p) for p in geom(way(22230259))][::-1][1:]   # south -> north
def offset(poly, d):  # +d = right of travel direction
    out = []
    for i, (u, v) in enumerate(poly):
        a = poly[max(0, i - 1)]; b = poly[min(len(poly) - 1, i + 1)]
        du, dv = b[0] - a[0], b[1] - a[1]; L = math.hypot(du, dv) or 1
        out.append((u + dv / L * d, v - du / L * d))
    return out
LAS_HW = W['residential'][0] / 2 + 1.0                                # east sidewalk centre
east = offset(las, LAS_HW)
SIDE_V = -14.5                                                         # north sidewalk of Calle Loíza (house model)
corner = (east[0][0], SIDE_V)
# where Las Américas meets the coast road; step out onto the sand and walk to the water
end_en = uv2en(*east[-1])
sand_e = end_en[0] - 14
route = [(-4.8, -7.4), (-4.8, SIDE_V), corner] + [p for p in east[1:]]
ent = en2uv(end_en[0] - 4, end_en[1] + 14)
route.append(ent)
sh = shore_n(sand_e)
route.append(en2uv(sand_e, sh - 9))
route.append(en2uv(sand_e - 2, sh - 0.6))
# drop route points that double back (the OSM line has tiny zig-zags)
clean = [route[0]]
for p in route[1:]:
    if math.hypot(p[0] - clean[-1][0], p[1] - clean[-1][1]) > 1.0: clean.append(p)
route = clean
cum = [0.0]
for a, b in zip(route, route[1:]): cum.append(cum[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
def at_v(v):  # distance along the route where it first reaches house-frame v (for the Las Américas legs)
    for i in range(len(route) - 1):
        a, b = route[i], route[i + 1]
        if (a[1] - v) * (b[1] - v) <= 0 and b[1] != a[1] and i >= 2:
            f = (v - a[1]) / (b[1] - a[1]); return cum[i] + f * (cum[i + 1] - cum[i])
    return None
def at_i(i): return cum[i]
def heading(i):  # yaw (deg, house frame, 0 = +v) of the leg starting at point i
    a, b = route[i], route[min(i + 1, len(route) - 1)]
    return rnd(math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])), 0)
lav = en2uv(-72, 72)[1]       # Calle Teniente Lavergne crossing
ten = en2uv(-70, 165)[1]      # beside the tennis courts
bb = en2uv(-66, 105)[1]       # the baseball field
pat = en2uv(-42, 280)[1]      # Calle General Patton crossing
N = len(route) - 1
stops = [
    {'id': 'gate', 's': 0, 'yaw': 180, 'pitch': 0, 't': 'Front gate', 'x': 'Out the white gate onto Calle Loíza. The beach is about 440 m away: west to the corner, then straight north up Avenida Las Américas. Building outlines, heights and roof colours are measured; wall colours, windows, parked cars, most street lights and the crossings are stand-ins (?).'},
    {'id': 'loiza', 's': rnd(at_i(1) + 6, 1), 'yaw': -90, 'pitch': 0, 't': 'Calle Loíza', 'x': 'Turn right (west) on the sidewalk. Calle Loíza (PR-37) is the busy one: buses, shops and food further east and west. The corner is about 70 m ahead.'},
    {'id': 'corner', 's': rnd(at_i(2), 1), 'yaw': 0, 'pitch': 0, 't': 'Corner · Avenida Las Américas', 'x': 'Turn right (north) onto Avenida Las Américas. It runs straight to the ocean. Houses on your right, Parque Barbosa starts on your left.'},
    {'id': 'lavergne', 's': rnd(at_v(lav), 1), 'yaw': 0, 'pitch': 0, 't': 'Calle Teniente Lavergne', 'x': 'First cross street, with a bus stop on each side. Keep straight.'},
    {'id': 'park', 's': rnd(at_v(bb), 1), 'yaw': -60, 'pitch': -2, 't': 'Parque Barbosa · baseball field', 'x': 'Parque Dr. José Celso Barbosa on the left: the baseball diamond, paths and big shade trees. Public park, open daytime.'},
    {'id': 'tennis', 's': rnd(at_v(ten), 1), 'yaw': -70, 'pitch': -2, 't': 'Parque Barbosa · tennis courts', 'x': 'Four public tennis courts behind the fence on the left, a parking lot beyond them, the running track further west.'},
    {'id': 'patton', 's': rnd(at_v(pat), 1), 'yaw': 10, 'pitch': 0, 't': 'Calle General Patton', 'x': 'The avenue bends right toward the water. You can already see the ocean between the palms.'},
    {'id': 'access', 's': rnd(at_i(N - 3), 1), 'yaw': -10, 'pitch': 0, 't': 'Beach access · the coast road', 'x': 'Cross the coast road. This end is Último Trolley / Ocean Park, the beach in front of Parque Barbosa. No lifeguard stand or chairs are mapped here.'},
    {'id': 'sand', 's': rnd(at_i(N - 2) + 6, 1), 'yaw': -15, 'pitch': -2, 't': 'On the sand', 'x': 'The sand is about %d m wide here and widens to ~%d m further west, with palms along the back.' % (round(sh - sandS[min(range(len(sandS)), key=lambda i: abs(sandS[i][0] - sand_e))][1]), round(max(n - s for (_, n), (_, s) in zip(shore, sandS))))},
    {'id': 'water', 's': rnd(cum[-1], 1), 'yaw': -6, 'pitch': -5, 't': 'The water\'s edge', 'x': 'The Atlantic, facing north. Reef and rocks show as dark patches to the east (right); the sandier bottom is to the west.'},
]
for s in stops:
    assert s['s'] is not None, s['id']
stops.sort(key=lambda s: s['s'])

# illustrative parked cars along the route's streets (real cars move; these are a guess for scale)
random.seed(7)
cars = []
CARCOL = ['#E9E9E6', '#2A2C30', '#8E949A', '#B8BCC0', '#7A1F1F', '#1F3B66', '#D8D3C8']
def curb_cars(poly, d, gap, skip):
    side = offset(poly, d); acc = 0
    for (u0, v0), (u1, v1) in zip(side, side[1:]):
        L = math.hypot(u1 - u0, v1 - v0); yaw = math.degrees(math.atan2(u1 - u0, v1 - v0)); t = 0
        while t < L:
            if random.random() > skip and not any(math.hypot(u0 + (u1 - u0) * t / L - lu, v0 + (v1 - v0) * t / L - lv) < 3 for lu, lv in lamps):
                cars.append([rnd(u0 + (u1 - u0) * t / L), rnd(v0 + (v1 - v0) * t / L), rnd(yaw, 0), random.randrange(len(CARCOL))])
            t += gap
curb_cars(las[1:-2], -(W['residential'][0] / 2 - 1.1), 6.2, 0.45)
curb_cars(las[1:-2], (W['residential'][0] / 2 - 1.1), 6.2, 0.55)
loiza = [en2uv(*p) for p in geom(way(406040156))]
curb_cars([p for p in loiza if -80 < p[0] < 60], -(W['primary'][0] / 2 - 1.1), 6.4, 0.5)
cars = [c for c in cars if not (-6 < c[0] < 8 and c[1] > -17)]    # keep the house's curb clear


# street-name signs on the corners the walk passes, and painted crossings where it crosses a street (crossings: a guess)
def at_s(sv):
    for i in range(1, len(route)):
        if sv <= cum[i]:
            a, b = route[i - 1], route[i]; f = (sv - cum[i - 1]) / ((cum[i] - cum[i - 1]) or 1)
            return (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, b[0] - a[0], b[1] - a[1])
    a, b = route[-2], route[-1]; return (b[0], b[1], b[0] - a[0], b[1] - a[1])
signs, zebra = [], []
def post(sv, names, side=1.1):
    u, v, du, dv = at_s(sv); L = math.hypot(du, dv) or 1
    pu, pv = u + dv / L * side, v - du / L * side
    for k, (txt, yaw) in enumerate(names): signs.append([txt, rnd(pu, 2), rnd(pv, 2), rnd(yaw, 3), 2.75 - k * 0.26])
HALF = math.pi / 2
post(cum[2] - 2.5, [('Calle Loíza', 0.0), ('Av. Las Américas', HALF)], -1.4)
for sid, nm in (('lavergne', 'C. Tte. Lavergne'), ('patton', 'C. Gral. Patton')):
    sv = next(x['s'] for x in stops if x['id'] == sid)
    post(sv - 6, [(nm, 0.0), ('Av. Las Américas', HALF)], 1.0)
    u, v, du, dv = at_s(sv); L = math.hypot(du, dv) or 1
    zebra.append([rnd(u), rnd(v), rnd(du / L, 3), rnd(dv / L, 3), 7.5])
u, v, du, dv = at_s(cum[-3] - 6); L = math.hypot(du, dv) or 1
zebra.append([rnd(u), rnd(v), rnd(du / L, 3), rnd(dv / L, 3), 8.0])

# no parked car right beside a tour stop or on a crossing (they'd fill the frame)
stop_pts = [at_s(x['s'])[:2] for x in stops] + [(z[0], z[1]) for z in zebra]
cars = [c for c in cars if all(math.hypot(c[0] - p[0], c[1] - p[1]) > 9 for p in stop_pts)]

def segs(pts): return [c for p in pts for c in (rnd(p[0]), rnd(p[1]))]
out = {
    'v': 1,
    'note': 'Built by _dev/beach/build_beach.py. House frame metres. Heights: Google 3D tiles. Outlines: OpenStreetMap. Colours: medians sampled from the tiles.',
    'sea': rnd(SEA, 2), 'cols': COLS, 'carcols': CARCOL,
    'terr': {'u0': TU0, 'v0': TV0, 'd': TD, 'nu': NU, 'nv': NV, 'h': terr},
    'tex': {'u0': -262, 'v0': -48, 'u1': 104, 'v1': 570},
    'shore': segs([en2uv(e, n) for e, n in shore]),
    'sandS': segs([en2uv(e, s) for e, s in sandS]),
    'areas': areas, 'roads': roads, 'signs': signs, 'zebra': zebra, 'blds': blds, 'trees': tree_out, 'lamps': lamps, 'cars': cars,
    'route': segs(route), 'cum': [rnd(c) for c in cum], 'stops': stops,
    'stats': {'route_m': rnd(cum[-1], 0), 'buildings': len(blds), 'measured_h': sum(1 for b in blds if b[3] == 'm'),
              'trees': len(tree_out), 'palms': sum(1 for t in tree_out if t[3]), 'lamps': len(lamps), 'cars': len(cars)}
}
s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
open(OUT, 'w').write(s)
print('wrote', OUT, len(s) // 1024, 'KB'); print(json.dumps(out['stats'])); print(json.dumps(COLS))
print('sea', SEA, 'stops', [(x['id'], x['s']) for x in stops])
