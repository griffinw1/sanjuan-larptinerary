#!/usr/bin/env python3
"""Day routes for the Map tab: house → each stop in time order → house, with real walk / drive legs.

Writes data/dayroutes.json, which build.py inlines as T.dayroutes (86m-map3d draws it when a day chip is tapped).

- Stops come from data/trip.json days[i].stops (never edited here). Coordinates come from trip.json places, data/distances.json
  (restaurants / bars) or the SPOTS table below. Each stop is classified by STOP_MAP (explicit), else automatically:
    * "At the house" chip / house cat           → a row on the house node (no leg)
    * travel stop that says Uber / van          → sets the mode of the NEXT leg (it is a leg, not a pin)
    * title names a known place                 → a numbered pin
    * anything else                             → skipped (printed, so you can add it to STOP_MAP)
- Leg mode: a travel stop's text wins (van / Uber), then LEG_MODE overrides, then distance: walk under 1.2 km, otherwise car.
- Routing: FOSSGIS OSRM (routing.openstreetmap.de) routed-foot / routed-car, geometries=geojson. Cached by endpoints in the
  existing data/dayroutes.json, so a re-run only routes legs that changed. Geometry is simplified (RDP) and rounded to 5 dp.
Run: python3 -I _dev/dayroutes.py   (then python3 _dev/build.py). --fresh ignores the cache.
"""
import json, math, os, re, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "dayroutes.json")
UA = {"User-Agent": "trip-site-dayroutes/1.0"}
WALK_KM = 1.2

# spots that aren't in trip.json places or distances.json: [lat, lng, short name]
SPOTS = {
    "cristo": [18.46399, -66.11772, "Calle del Cristo"],          # Capilla del Cristo (Nominatim), top of the walk down to La Perla
    "cangrejos": [18.45534, -65.99388, "Boca de Cangrejos"],     # Cangrejos Yacht Club, PR-187 (Nominatim); Ocean Pro launches here
    "atvranch": [18.36468, -65.76356, "ATV ranch"],              # approx: El Yunque foothills (Carabalí's spot); PR As A Local's ranch isn't published
}

# explicit stop handling. kind: house | pin | leg | skip.
#   pin:  where = place id (trip.json places) / distances.json name / SPOTS key; optional time + title overrides
#   leg:  mode (walk|car|van) + label for the leg it sits on
STOP_MAP = {
    "s0-fly": {"kind": "pin", "where": "sju", "time": "4:13 PM", "title": "Land at SJU (Frontier from Boston)"},
    "s0-uber": {"kind": "leg", "mode": "car", "label": "Uber XL"},
    "s0-out": {"kind": "pin", "where": "placita", "title": "Going out: El Tap, then La Placita"},
    "s1-kasalta": {"kind": "pin", "where": "Kasalta"},
    "s1-morro": {"kind": "pin", "where": "morro", "mode": "car", "label": "Uber XL"},
    "s1-walk": {"kind": "pin", "where": "cristo"},
    "s1-lunch": {"kind": "pin", "where": "jibarito"},
    "s1-sancris": {"kind": "pin", "where": "sancristobal"},
    "s1-dinner": {"kind": "pin", "where": "vianda"},
    "s1-factoria": {"kind": "pin", "where": "factoria", "title": "Going out: La Factoría"},
    "s2-leave": {"kind": "leg", "mode": "van", "label": "Tour van"},
    "s2-atv": {"kind": "pin", "where": "atvranch"},
    "s2-kiosks": {"kind": "pin", "where": "kiosks", "mode": "van", "label": "Tour van"},
    "s2-home": {"kind": "leg", "mode": "van", "label": "Tour van", "home": True},
    "s3-leave": {"kind": "leg", "mode": "van", "label": "East Island van"},
    "s3-boat": {"kind": "pin", "where": "marina"},
    "s3-back": {"kind": "leg", "mode": "van", "label": "East Island van", "home": True},
    "s4-cars": {"kind": "pin", "where": "Pinky's", "title": "Coffee: Pinky's"},
    "s4-jetski": {"kind": "pin", "where": "cangrejos"},
    "s4-pinones": {"kind": "pin", "where": "micasita", "mode": "walk", "label": "Walk"},
    "s4-beach": {"kind": "pin", "where": "barbosa"},
    "s4-dinner": {"kind": "pin", "where": "loiza"},
    "s4-bars": {"kind": "pin", "where": "placita", "title": "Going out: JungleBird / La Placita"},
    "s5-beach": {"kind": "pin", "where": "barbosa"},
    "s5-sunset": {"kind": "pin", "where": "condado"},
    "s5-dinner": {"kind": "pin", "where": "mariopagan"},
    "s5-bed": {"kind": "pin", "where": "placita", "title": "Going out: La Placita", "mode": "car", "label": "Uber"},
    "s3-home": {"kind": "house"},
    "s5-pack": {"kind": "house"},
    "s6-alarm": {"kind": "house"},
    "s6-cars": {"kind": "leg", "mode": "car", "label": "Uber XL"},
    "s6-fly": {"kind": "pin", "where": "sju", "title": "Frontier SJU → BOS"},
}


def load(p, d):
    p = os.path.join(ROOT, p)
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return json.load(r)


def hav(a, b):  # a, b = [lng, lat] → km
    R, r = 6371, math.pi / 180
    dla, dlo = (b[1] - a[1]) * r, (b[0] - a[0]) * r
    x = math.sin(dla / 2) ** 2 + math.cos(a[1] * r) * math.cos(b[1] * r) * math.sin(dlo / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))


def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        ax, ay = pts[i]; bx, by = pts[j]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        best, bi = -1, -1
        for k in range(i + 1, j):
            px, py = pts[k]
            if L == 0:
                d = (px - ax) ** 2 + (py - ay) ** 2
            else:
                t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
                d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if d > best:
                best, bi = d, k
        if best > eps * eps:
            keep[bi] = True
            stack += [(i, bi), (bi, j)]
    return [p for p, k in zip(pts, keep) if k]


def to_min(t):
    m = re.fullmatch(r"(\d{1,2}):(\d{2})", str(t or ""))
    return int(m.group(1)) * 60 + int(m.group(2)) if m else None


def day_minutes(stops):
    """Same rule as the template's dayMinutes(): stop times have no AM/PM, read forward, add 12 h when the clock goes back."""
    out, prev = [], -1
    for s in stops:
        m = to_min(s.get("time"))
        if m is None:
            out.append(max(prev, 0)); continue
        while prev >= 0 and m < prev:
            m += 720
        out.append(m); prev = m
    return out


def fmt12(m):
    h, mi = (m // 60) % 24, m % 60
    return "%d:%02d %s" % ((h + 11) % 12 + 1, mi, "AM" if h < 12 else "PM")


def main():
    fresh = "--fresh" in sys.argv
    trip = load("data/trip.json", {})
    dist = load("data/distances.json", {})
    old = {} if fresh else load("data/dayroutes.json", {}).get("_cache", {})
    places = {p["id"]: p for p in trip["places"]}
    house = [p for p in trip["places"] if p["cat"] == "home"][0]
    H = [house["lng"], house["lat"]]
    norm = lambda s: "".join(c for c in (s or "").split("(")[0].lower() if c.isalnum())

    def where(w):
        if w in places:
            p = places[w]; return [p["lng"], p["lat"]], p["id"], p.get("short") or p["name"]
        if w in SPOTS:
            s = SPOTS[w]; return [s[1], s[0]], None, s[2]
        for k, v in dist.items():
            if k == w or norm(k) == norm(w):
                return [v["lng"], v["lat"]], None, k.split("(")[0].strip()
        raise SystemExit("unknown place for a stop: " + w)

    def auto(s):
        """fallback for stops not in STOP_MAP"""
        chips = " ".join(s.get("chips") or [])
        txt = (s.get("title", "") + " " + re.sub("<[^>]+>", "", s.get("text", ""))).lower()
        if "at the house" in chips.lower():
            return {"kind": "house"}
        if s.get("cat") == "travel":
            if " van" in txt: return {"kind": "leg", "mode": "van", "label": "Van"}
            if "uber" in txt: return {"kind": "leg", "mode": "car", "label": "Uber XL" if "xl" in txt else "Uber"}
        t = norm(s.get("title"))
        for p in trip["places"]:
            if p["cat"] != "home" and (norm(p["name"]) in t or norm(p.get("short")) in t):
                return {"kind": "pin", "where": p["id"]}
        for k in dist:
            if len(norm(k)) > 4 and norm(k) in t:
                return {"kind": "pin", "where": k}
        return {"kind": "skip"}

    cache, used = dict(old), set()

    def route(mode, a, b):
        prof = "foot" if mode == "walk" else "car"
        key = "%s|%.5f,%.5f|%.5f,%.5f" % (prof, a[0], a[1], b[0], b[1])
        used.add(key)
        if key in cache:
            return cache[key]
        url = "https://routing.openstreetmap.de/routed-%s/route/v1/driving/%.5f,%.5f;%.5f,%.5f?overview=full&geometries=geojson" % (prof, a[0], a[1], b[0], b[1])
        for attempt in range(3):
            try:
                j = get(url); break
            except Exception as e:
                print("  router retry", attempt + 1, e); time.sleep(2 + attempt * 3)
        else:
            raise SystemExit("router failed for " + key)
        time.sleep(0.7)
        r = j["routes"][0]
        km_ = r["distance"] / 1000
        eps = 0.00003 if prof == "foot" else (0.00008 if km_ < 20 else 0.00022)
        g = [[round(x, 5), round(y, 5)] for x, y in rdp(r["geometry"]["coordinates"], eps)]
        cache[key] = {"min": max(1, round(r["duration"] / 60)), "km": round(km_, 1), "g": g}
        return cache[key]

    days = {}
    for di, d in enumerate(trip["days"]):
        mins = day_minutes(d["stops"])
        nodes = []          # {k, n, ll, place, name, rows}
        pend_leg = None     # leg info from a travel stop waiting for the next node

        def house_node():
            if nodes and nodes[-1]["k"] == "house":
                return nodes[-1]
            nodes.append({"k": "house", "ll": H, "place": house["id"], "name": "The house", "rows": []})
            return nodes[-1]

        for s, m in zip(d["stops"], mins):
            c = STOP_MAP.get(s["id"]) or auto(s)
            row = {"sid": s["id"], "time": c.get("time") or fmt12(m), "title": c.get("title") or re.sub("<[^>]+>", "", s["title"])}
            k = c["kind"]
            if k == "skip":
                print("  skip (no place):", s["id"], s["title"]); continue
            if k == "leg":
                pend_leg = {"mode": c["mode"], "label": c["label"], "sid": s["id"], "time": row["time"], "title": row["title"]}
                if c.get("home"):
                    if not nodes:
                        house_node()
                    nodes.append({"k": "house", "ll": H, "place": house["id"], "name": "The house", "rows": [], "leg": pend_leg})
                    pend_leg = None
                continue
            if k == "house":
                if not nodes or nodes[-1]["k"] != "house":
                    nodes.append({"k": "house", "ll": H, "place": house["id"], "name": "The house", "rows": [], "leg": pend_leg})
                    pend_leg = None
                nodes[-1]["rows"].append(row); continue
            ll, pid, name = where(c["where"])
            if not nodes and pid != "sju":
                house_node()   # the day starts at the house
            leg = pend_leg or ({"mode": c["mode"], "label": c["label"]} if c.get("mode") else None)
            pend_leg = None
            if nodes and nodes[-1]["ll"] == ll and nodes[-1]["k"] != "house":
                nodes[-1]["rows"].append(row); continue
            nodes.append({"k": "pin", "ll": ll, "place": pid, "name": name, "rows": [row], "leg": leg})
        if nodes and nodes[-1]["k"] != "house" and nodes[-1]["place"] != "sju":
            nodes.append({"k": "house", "ll": H, "place": house["id"], "name": "The house", "rows": [], "leg": pend_leg})
        elif pend_leg and nodes:
            nodes.append({"k": "house", "ll": H, "place": house["id"], "name": "The house", "rows": [], "leg": pend_leg})
        # if the day ends at SJU after a house node, the last leg comes from the travel stop (pend_leg) already attached

        legs, n = [], 0
        for i, nd in enumerate(nodes):
            if nd["k"] == "pin":
                n += 1; nd["n"] = n
            if i == 0:
                continue
            a, b = nodes[i - 1]["ll"], nd["ll"]
            info = nd.pop("leg", None) or {}
            if a == b:
                continue
            mode = info.get("mode") or ("walk" if hav(a, b) < WALK_KM else "car")
            r = route(mode, a, b)
            leg = {"i": i, "m": mode, "lbl": info.get("label") or ("Walk" if mode == "walk" else "Uber"), "min": r["min"], "km": r["km"], "g": r["g"]}
            for f in ("sid", "time", "title"):
                if info.get(f):
                    leg[f] = info[f]
            legs.append(leg)
        for nd in nodes:
            nd.pop("leg", None)
            nd["ll"] = [round(nd["ll"][0], 5), round(nd["ll"][1], 5)]
            if nd["k"] == "house":
                nd.pop("n", None)
        days["d%d" % di] = {"nodes": nodes, "legs": legs}
        print("d%d %s: %d pins, %d legs (%s)" % (di, d["dow"], n, len(legs), ", ".join("%s %dmin" % (l["m"], l["min"]) for l in legs)))

    out = {"house": [round(H[0], 5), round(H[1], 5)], "walk_km": WALK_KM, "days": days,
           "_cache": {k: v for k, v in cache.items() if k in used}}
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("wrote %s (%.0f KB)" % (os.path.relpath(OUT, ROOT), os.path.getsize(OUT) / 1024))


if __name__ == "__main__":
    main()
