#!/usr/bin/env python3
"""Build index.html from src/template.html + data/trip.json + media/manifest.json.

Usage:  python3 _dev/build.py

Injects the data with plain str.replace on two tokens (never f-strings, so "$"
in prices can't get mangled). "</" is escaped as "<\\/" so nothing in the JSON
can close the <script> tag.
"""
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATE = os.path.join(ROOT, "src", "template.html")
TRIP = os.path.join(ROOT, "data", "trip.json")
MANIFEST = os.path.join(ROOT, "media", "manifest.json")
OUT = os.path.join(ROOT, "index.html")

TOK_TRIP = "/*__TRIP__*/null"
TOK_MEDIA = "/*__MEDIA__*/[]"

REQUIRED = {
    "people": list, "maybe_note": str, "countdown": dict, "hero_stats": list,
    "days": list, "plans_lead": str, "activities": list, "votes_store": dict,
    "house": dict, "flights": dict, "getting_around": list, "food": dict,
    "booking": list, "packing": dict, "places": list,
}
DAY_KEYS = ["dow", "dnum", "chip", "date_short", "date_long", "title", "glance", "intro", "banner", "stops"]
ACT_KEYS = ["id", "title", "emoji", "status", "summary", "facts", "caveat", "photo", "options"]
HOUSE_KEYS = ["name", "booked_by", "blurb", "photo", "photo_credit", "area", "checkin_day", "checkin_time",
              "checkout_day", "checkout_time", "facts", "url", "maps_url", "notes", "rooms", "money", "splitwise"]
PLACE_KEYS = ["id", "name", "short", "lat", "lng", "cat", "letter", "note", "day", "zoom"]
BOOK_KEYS = ["id", "title", "text", "urgency", "when", "done", "who", "owner", "url", "url_label"]
ACT_IDS = {"oldsj", "boat", "jetski", "atv"}
# things that must never appear on the public page
FORBIDDEN = [r"sevn\.ly", r"splitwise\.com/join", r"confirmation code", r"door code:\s*\d", r"wi-?fi password"]


def die(msg):
    print("BUILD FAILED: " + msg)
    sys.exit(1)


def media_key(m):
    """Same key rule as the template: subject, or subject_N for *_N.webp files."""
    mm = re.search(r"_(\d)\.webp$", m.get("file", ""))
    return m["subject"] + ("_" + mm.group(1) if mm else "")


def validate(t, media):
    errs, warns = [], []
    for k, typ in REQUIRED.items():
        if k not in t:
            errs.append("missing top-level key: " + k)
        elif not isinstance(t[k], typ):
            errs.append("%s should be %s" % (k, typ.__name__))
    if errs:
        return errs, warns
    slugs = [p["slug"] for p in t["people"]]
    if len(slugs) != 12 or len(set(slugs)) != 12:
        errs.append("expected 12 unique people, got %d" % len(set(slugs)))
    if len(t["days"]) != 7:
        errs.append("expected 7 days, got %d" % len(t["days"]))
    act_ids = {a.get("id") for a in t["activities"]}
    if act_ids != ACT_IDS:
        errs.append("activity ids %s != %s" % (sorted(act_ids), sorted(ACT_IDS)))
    for a in t["activities"]:
        for k in ACT_KEYS:
            if k not in a:
                errs.append("activity %s missing %s" % (a.get("id"), k))
        if not re.fullmatch(r"[a-z]+", a.get("id", "")):
            errs.append("activity id must be a-z only (vote encoding): " + a.get("id", ""))
        if a.get("status") not in ("definite", "vote"):
            errs.append("activity %s bad status" % a.get("id"))
    stop_ids = set()
    panel_ids = {"overview", "days", "plans", "lodging", "travel", "map-tab", "food", "booking", "packing"}
    for i, d in enumerate(t["days"]):
        for k in DAY_KEYS:
            if k not in d:
                errs.append("day %d missing %s" % (i, k))
        if d.get("banner") and d["banner"] not in media:
            warns.append("day %d banner '%s' has no photo yet" % (i, d["banner"]))
        if not any(s.get("star") for s in d.get("stops", [])):
            warns.append("day %d has no star stop" % i)
        for s in d.get("stops", []):
            sid = s.get("id", "")
            if sid in stop_ids or sid in panel_ids or re.fullmatch(r"d\d|day\d", sid):
                errs.append("stop id clash: " + sid)
            stop_ids.add(sid)
            if s.get("vote") and s["vote"] not in act_ids:
                errs.append("stop %s votes on unknown activity %s" % (sid, s["vote"]))
            if s.get("photo") and s["photo"] not in media:
                warns.append("stop %s photo '%s' has no photo yet" % (sid, s["photo"]))
    for a in t["activities"]:
        if a.get("photo") and a["photo"] not in media:
            warns.append("activity %s photo '%s' has no photo yet" % (a["id"], a["photo"]))
    for k in HOUSE_KEYS:
        if k not in t["house"]:
            errs.append("house missing " + k)
    if t["house"].get("splitwise"):
        errs.append("house.splitwise must stay null (private link)")
    for p in t["places"]:
        for k in PLACE_KEYS:
            if k not in p:
                errs.append("place %s missing %s" % (p.get("id"), k))
        if not (17.8 < p.get("lat", 0) < 18.6 and -67.4 < p.get("lng", 0) < -65.2):
            errs.append("place %s coords outside Puerto Rico" % p.get("id"))
        if p.get("cat") not in ("home", "activity", "food", "night", "travel"):
            errs.append("place %s bad cat" % p.get("id"))
    for b in t["booking"]:
        for k in BOOK_KEYS:
            if k not in b:
                errs.append("booking %s missing %s" % (b.get("id"), k))
        if b.get("go") and b["go"] not in panel_ids | {"money"}:
            errs.append("booking %s go '%s' is not a tab" % (b.get("id"), b["go"]))
        if b.get("urgency") not in ("now", "soon", "later"):
            errs.append("booking %s bad urgency" % b.get("id"))
        w = b.get("who")
        ws = w if isinstance(w, list) else [w]
        for x in ws:
            if x != "all" and x not in slugs:
                errs.append("booking %s who '%s' unknown" % (b.get("id"), x))
    if len(t["food"].get("nights", [])) != 6:
        errs.append("food.nights should have 6 entries (Sat–Thu)")
    for k in ("start", "end"):
        if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d", t["countdown"].get(k, "")):
            errs.append("countdown.%s not ISO with offset" % k)
    for k in ("base", "app", "prefix"):
        if not t["votes_store"].get(k):
            errs.append("votes_store missing " + k)
    blob = json.dumps(t, ensure_ascii=False)
    for pat in FORBIDDEN:
        if re.search(pat, blob, re.I):
            errs.append("forbidden private content matched: " + pat)
    return errs, warns


def main():
    tpl = open(TEMPLATE, encoding="utf-8").read()
    for tok in (TOK_TRIP, TOK_MEDIA):
        if tpl.count(tok) != 1:
            die("token %s found %d times in template" % (tok, tpl.count(tok)))
    trip = json.load(open(TRIP, encoding="utf-8"))
    media_list = []
    if os.path.exists(MANIFEST):
        raw = json.load(open(MANIFEST, encoding="utf-8"))
        media_list = raw if isinstance(raw, list) else raw.get("items", raw.get("media", []))
        # keep only entries whose file actually exists, with page-relative paths
        keep = []
        for m in media_list:
            f = m.get("file", "")
            rel = f if f.startswith("media/") else "media/" + os.path.basename(f)
            if os.path.exists(os.path.join(ROOT, rel)):
                m = dict(m)
                m["file"] = rel
                keep.append(m)
            else:
                print("  skip media (file missing): " + f)
        media_list = keep
    media = {media_key(m): m for m in media_list if m.get("subject")}

    errs, warns = validate(trip, media)
    for w in warns:
        print("  warn: " + w)
    if errs:
        for e in errs:
            print("  error: " + e)
        die("%d validation error(s)" % len(errs))

    def js(obj):
        return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")

    # optional side data files (written by scrape agents; merged here so nobody races on trip.json)
    hp = os.path.join(ROOT, "data", "house.json")
    if os.path.exists(hp):
        trip["house_layout"] = json.load(open(hp, encoding="utf-8"))
        print("  house layout: %d floors, %d spaces" % (len(trip["house_layout"].get("floors", [])), len(trip["house_layout"].get("spaces", []))))
    xp = os.path.join(ROOT, "data", "distances.json")
    if os.path.exists(xp):
        trip["distances"] = json.load(open(xp, encoding="utf-8"))
        print("  distances: %d places" % len(trip["distances"]))
    rtp = os.path.join(ROOT, "data", "dayroutes.json")
    if os.path.exists(rtp):  # written by _dev/dayroutes.py; "_cache" is the router cache, not page data
        dr = json.load(open(rtp, encoding="utf-8"))
        dr.pop("_cache", None)
        trip["dayroutes"] = dr
        print("  day routes: %d days, %d legs" % (len(dr.get("days", {})), sum(len(d.get("legs", [])) for d in dr.get("days", {}).values())))
    cp = os.path.join(ROOT, "data", "compare.json")
    if os.path.exists(cp):
        trip["compare"] = json.load(open(cp, encoding="utf-8"))
        print("  compare: %d activities" % len(trip["compare"].get("activities", {})))
    dvp = os.path.join(ROOT, "data", "dinnervote.json")
    if os.path.exists(dvp):  # 89c-dinnervote: the two "how fancy" dinner nights
        trip["dinnervote"] = json.load(open(dvp, encoding="utf-8"))
        print("  dinner vote: %d options" % len(trip["dinnervote"].get("options", [])))
    op = os.path.join(ROOT, "data", "outfits.json")
    if os.path.exists(op):  # 99d-outfits: suitcase planner + outfit builder (Packing tab)
        trip["outfits"] = json.load(open(op, encoding="utf-8"))
        print("  outfits: %d items, %d group items" % (len(trip["outfits"].get("items", [])), len(trip["outfits"].get("group", []))))
    dp = os.path.join(ROOT, "data", "restaurant_details.json")
    if os.path.exists(dp):
        trip["restaurant_details"] = json.load(open(dp, encoding="utf-8"))
        print("  restaurant details: %d places" % len(trip["restaurant_details"]))
    rp = os.path.join(ROOT, "data", "restaurant_photos.json")
    if os.path.exists(rp):
        rph = json.load(open(rp, encoding="utf-8"))
        trip["restaurant_photos"] = rph  # 85-food uses it for places that have no Food card (private-room picks)
        norm = lambda s: "".join(c for c in (s or "").lower() if c.isalnum())
        keys = {norm(k): v for k, v in rph.items() if v}
        hits = 0
        for grp in ("nights", "casual", "nightlife"):
            for it in trip.get("food", {}).get(grp, []):
                v = keys.get(norm(it.get("name")))
                if v is None:  # "La Cueva del Mar (Calle Loíza)" → match on the name before the bracket
                    v = keys.get(norm((it.get("name") or "").split("(")[0]))
                if v:
                    it["photos"] = v; hits += 1
        for d in trip.get("days", []):
            for s in d.get("stops", []):
                t = norm(s.get("title"))
                for k, v in keys.items():
                    if k and k in t:
                        s["rphotos"] = v; hits += 1
                        break
        print("  restaurant photos merged into %d items" % hits)
    # cache-bust: every "media/..." path in the data gets ?v=<short hash of the file's bytes>,
    # so a re-cropped photo shows up on GitHub Pages without waiting out its cache
    hashes = {}

    def bust(v):
        if isinstance(v, dict):
            return {k: bust(x) for k, x in v.items()}
        if isinstance(v, list):
            return [bust(x) for x in v]
        if isinstance(v, str) and v.startswith("media/") and "?" not in v:
            fp = os.path.join(ROOT, v)
            if v not in hashes:
                hashes[v] = hashlib.sha1(open(fp, "rb").read()).hexdigest()[:8] if os.path.isfile(fp) else None
            if hashes[v]:
                return v + "?v=" + hashes[v]
        return v

    trip = bust(trip)
    media_list = bust(media_list)
    print("  cache-busted %d media files" % sum(1 for h in hashes.values() if h))
    html = tpl.replace(TOK_TRIP, js(trip)).replace(TOK_MEDIA, js(media_list))
    # feature modules: src/features/*.css and *.js, inlined in name order (str.replace, never f-strings)
    fdir = os.path.join(ROOT, "src", "features")
    fcss, fjs = [], []
    if os.path.isdir(fdir):
        for name in sorted(os.listdir(fdir)):
            p = os.path.join(fdir, name)
            if name.endswith(".css"):
                fcss.append("/* " + name + " */\n" + open(p, encoding="utf-8").read())
            elif name.endswith(".js"):
                fjs.append("/* " + name + " */\n;(function(){\n" + open(p, encoding="utf-8").read().replace("</script", "<\\/script") + "\n})();")
    # Spanish dictionary for 05-lang.js (window.ES), inlined before the features script
    esp = os.path.join(ROOT, "data", "es.json")
    tok_es = "/*__ES__*/{}"
    if html.count(tok_es) == 1:
        es = json.load(open(esp, encoding="utf-8")) if os.path.exists(esp) else {}
        html = html.replace(tok_es, js(es))
        print("  es: %d exact, %d patterns" % (len(es.get("exact", {})), len(es.get("patterns", []))))
    html = html.replace("/*__FEATURES_CSS__*/", "\n".join(fcss)).replace("/*__FEATURES_JS__*/", "\n".join(fjs))
    if fcss or fjs:
        print(f"  features: {len(fcss)} css, {len(fjs)} js")
    open(OUT, "w", encoding="utf-8").write(html)

    stops = sum(len(d["stops"]) for d in trip["days"])
    votes = sum(1 for a in trip["activities"] if a["status"] == "vote")
    print("Built %s (%.0f KB)" % (os.path.relpath(OUT, ROOT), len(html.encode("utf-8")) / 1024))
    print("  %d people · %d days / %d stops · %d activities (%d to vote) · %d booking items · %d places · %d photos"
          % (len(trip["people"]), len(trip["days"]), stops, len(trip["activities"]), votes,
             len(trip["booking"]), len(trip["places"]), len(media_list)))


if __name__ == "__main__":
    main()
