"""Shared helpers for the beach build: lat/lng <-> east/north metres <-> house frame (u, v)."""
import json, math, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, '_loop', 'beach')          # gitignored inputs (OSM, tile heights, ortho)
LAT, LNG = 18.44955, -66.04692                      # anchor, same as _loop/measure.html
KX, KY = 111320 * math.cos(math.radians(LAT)), 110574
E0, N0, ROT = -4.9, 0.2, math.radians(6)            # fitted: house-frame origin in e/n, facade rotation
G0 = -42.4                                          # tile (ellipsoid) height of the ground at the house = model y 0
def ll2en(lng, lat): return ((lng - LNG) * KX, (lat - LAT) * KY)
def en2uv(e, n):
    de, dn = e - E0, n - N0
    return (de * math.cos(ROT) - dn * math.sin(ROT), de * math.sin(ROT) + dn * math.cos(ROT))
def uv2en(u, v):
    return (E0 + u * math.cos(ROT) + v * math.sin(ROT), N0 - u * math.sin(ROT) + v * math.cos(ROT))
def load(name): return json.load(open(os.path.join(SRC, name)))
