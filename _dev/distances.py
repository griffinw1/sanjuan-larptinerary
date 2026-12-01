#!/usr/bin/env python3
"""Drive + walk time from the house to every restaurant / bar / café / place on the site.

Writes data/distances.json: {"<name>": {"lat","lng","car_min","car_km","walk_min","walk_km","approx"}}.
- Coordinates: research/food_nightlife.json, data/trip.json places, else geocoded from
  data/restaurant_details.json addresses via OpenStreetMap Nominatim (1 req/s, generic UA).
- Routing: FOSSGIS OSRM (routing.openstreetmap.de) car + foot profiles. Real road/sidewalk routes, not straight lines.
- From the house's real address (2157 Calle Loíza). Cached per place + house point; moving the house re-routes everything.
Run: python3 -I _dev/distances.py   (re-run after adding places; cached results are reused)
"""
import json, os, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "trip-site-distances/1.0"}
OUT = os.path.join(ROOT, "data", "distances.json")


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25) as r:
        return json.load(r)


def load(p, d):
    p = os.path.join(ROOT, p)
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d


trip = load("data/trip.json", {})
food = load("research/food_nightlife.json", {})
det = load("data/restaurant_details.json", {})
cache = load("data/distances.json", {})

home = [p for p in trip.get("places", []) if p.get("cat") == "home"][0]
H = (home["lat"], home["lng"])

pts = {}
for g in ("dinners", "casual", "nightlife"):
    for x in food.get(g, []):
        if x.get("lat") and (x.get("lng") or x.get("lon")):
            pts[x["name"]] = (float(x["lat"]), float(x.get("lng") or x.get("lon")))
for p in trip.get("places", []):
    if p.get("cat") != "home":
        pts.setdefault(p["name"], (p["lat"], p["lng"]))


def base(s):
    return "".join(c for c in s.split("(")[0].lower() if c.isalnum())


have = {base(k) for k in pts}
for name, d in det.items():
    if base(name) in have:
        continue
    if name in cache and cache[name].get("lat"):
        pts[name] = (cache[name]["lat"], cache[name]["lng"])
        continue
    addr = d.get("address") or ""
    import re
    a = addr.split(" · ")[0]
    a = re.sub(r"^\w+:\s*", "", a)                 # "Condado: 1351 Ashford Ave" -> "1351 Ashford Ave"
    a = re.sub(r"\(.*?\)", "", a).strip(" ,")      # drop "(across from Plaza San José)"
    a = re.sub(r"\bC\. de\b|\bC\.\s", "Calle ", a)  # "C. de San Sebastián" -> "Calle San Sebastián"
    a = re.sub(r"\bAv\.\s", "Avenida ", a)
    a_nozip = re.sub(r",?\s*PR\s*\d{5}", "", a).strip(" ,")
    nm = name.split("(")[0].strip()
    queries = [q for q in (a, a_nozip + ", Puerto Rico", nm + ", San Juan, Puerto Rico") if q and q != ", Puerto Rico"]
    found = None
    for q in queries:
        try:
            res = get("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pr&q=" + urllib.parse.quote(q))
            time.sleep(1.1)
            if res:
                found = (float(res[0]["lat"]), float(res[0]["lon"]), "nominatim: " + q); break
            ph = get("https://photon.komoot.io/api/?limit=1&lat=18.44&lon=-66.05&q=" + urllib.parse.quote(q))  # fallback geocoder
            time.sleep(0.6)
            f = (ph.get("features") or [None])[0]
            if f and abs(f["geometry"]["coordinates"][1] - 18.4) < 0.4:
                found = (f["geometry"]["coordinates"][1], f["geometry"]["coordinates"][0], "photon: " + q); break
        except Exception as e:
            print("geocode error", name, e)
    if found:
        pts[name] = (found[0], found[1]); print("geocoded", name, pts[name], found[2])
    else:
        print("NOT FOUND", name, "|", queries)


def route(profile, a, b):
    u = "https://routing.openstreetmap.de/routed-%s/route/v1/driving/%f,%f;%f,%f?overview=false" % (profile, a[1], a[0], b[1], b[0])
    j = get(u)
    r = j["routes"][0]
    return round(r["distance"] / 1000, 1), max(1, round(r["duration"] / 60))


out = {}
for name, p in pts.items():
    c = cache.get(name)
    if c and c.get("lat") == p[0] and c.get("lng") == p[1] and c.get("car_min") and c.get("from") == [H[0], H[1]]:
        out[name] = c
        continue
    try:
        ck, cm = route("car", H, p)
        time.sleep(0.6)
        wk, wm = route("foot", H, p)
        time.sleep(0.6)
        out[name] = {"lat": p[0], "lng": p[1], "car_km": ck, "car_min": cm, "walk_km": wk, "walk_min": wm, "from": [H[0], H[1]]}
        print("%-40s car %4.1f km %3d min | walk %4.1f km %3d min" % (name[:40], ck, cm, wk, wm))
    except Exception as e:
        print("route error", name, e)
json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("wrote", OUT, len(out))
