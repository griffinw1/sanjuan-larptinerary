#!/usr/bin/env python3
"""Tell Griffin inbox: pull, report, mark done.

Run with:  python3 -I _dev/inbox.py [options]

  (no args)                       pull every lpm_<slug>, print the report, write research/inbox_latest.json
  --json                          print the raw JSON instead of the report
  --mark-done SLUG:ID "reply"     mark one message done with a reply (repeatable)
  --note SLUG:ID "reply"          same, but status "note" (seen, not acted on)
  --reset SLUG                    write SLUG's key back to {"m":[],"r":{}} (only 'griffin' unless --force)
  --write                         actually write. Without it, everything is a dry run.

Writes are read-modify-write: read the key, change only the target message, re-read right before
writing and re-apply to the newest copy, write, then read back and verify that the change landed and
that no message that existed before the write was lost.
"""
import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TRIP = os.path.join(ROOT, "data", "trip.json")
HOUSE = os.path.join(ROOT, "data", "house.json")
OUT = os.path.join(ROOT, "research", "inbox_latest.json")
PREFIX = "lpm_"
CH = 190      # chars per chunk: the store rejects URL paths over ~260 chars
MAXCH = 14
UA = "Mozilla/5.0 (compatible; trip-inbox/1.0)"
KINDS = ["room", "flight", "plan", "food", "other"]
KLABEL = {"room": "ROOMS", "flight": "FLIGHTS", "plan": "OWN PLANS", "food": "FOOD", "other": "OTHER"}


def load_json(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


TRIPD = load_json(TRIP)
KV = TRIPD["votes_store"]
PEOPLE = [(p["slug"], p["name"]) for p in TRIPD["people"]]
NAME = dict(PEOPLE)
DAYS = TRIPD["days"]
ROOMS = {}
if os.path.exists(HOUSE):
    for f in load_json(HOUSE).get("floors", []):
        for r in f.get("rooms", []):
            ROOMS[r["id"]] = {"label": "%s · %s" % (f["name"], r["name"]), "beds": r.get("beds", ""), "sleeps": r.get("sleeps") or 0, "who": r.get("who")}


def b64e(o):
    s = json.dumps(o, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(s).decode("ascii").rstrip("=")


def b64d(s):
    s = s.replace("-", "+").replace("_", "/")
    s += "=" * (-len(s) % 4)
    return json.loads(base64.b64decode(s).decode("utf-8"))


def http(url, method="GET"):
    req = urllib.request.Request(url, method=method, headers={"User-Agent": UA, "Accept": "application/json"}, data=b"" if method == "POST" else None)
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.status, r.read().decode("utf-8", "replace")


def fnv(s):
    h = 0x811c9dc5
    for ch in s:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    out, digits = "", "0123456789abcdefghijklmnopqrstuvwxyz"
    while True:
        h, r = divmod(h, 36)
        out = digits[r] + out
        if not h:
            return out


def raw_get(key, tries=4):
    url = "%s/GetValue/%s/%s" % (KV["base"], KV["app"], urllib.parse.quote(key))
    last = None
    for i in range(tries):
        try:
            st, body = http(url)
            v = json.loads(body) if body.strip() else ""
            return v if isinstance(v, str) else ""
        except Exception as e:  # 503s / timeouts are normal for this store
            last = e
            time.sleep(0.6 * (i + 1))
    raise RuntimeError("GET %s failed: %s" % (key, last))


def raw_put(key, val):
    url = "%s/UpdateValue/%s/%s/%s" % (KV["base"], KV["app"], urllib.parse.quote(key), val)
    if len(urllib.parse.urlparse(url).path) > 258:
        raise RuntimeError("path too long for the store (%s)" % key)
    last = None
    for i in range(3):
        try:
            http(url, "POST")
            return
        except Exception as e:
            last = e
            time.sleep(0.8 * (i + 1))
    raise RuntimeError("POST %s failed: %s" % (key, last))


def kv_get(slug, tries=4):
    """Chunked record: header lpm_<slug> = "<n>-<fnv>", chunks lpm_<slug>_<i>. Torn reads are retried."""
    last = None
    for i in range(tries):
        try:
            h = raw_get(PREFIX + slug)
            m = re.match(r"^(\d{1,2})-([0-9a-z]{1,8})$", h or "")
            if not m:
                return {"m": [], "r": {}}
            enc = "".join(raw_get("%s%s_%d" % (PREFIX, slug, k)) for k in range(int(m.group(1))))
            if fnv(enc) != m.group(2):
                raise RuntimeError("torn read (hash mismatch)")
            o = b64d(enc)
            o.setdefault("m", [])
            o.setdefault("r", {})
            return o
        except Exception as e:
            last = e
            time.sleep(0.8 * (i + 1))
    raise RuntimeError("GET %s failed: %s" % (slug, last))


def kv_put(slug, rec):
    enc = b64e(rec)
    n = -(-len(enc) // CH)
    if n > MAXCH:
        raise RuntimeError("record for %s needs %d chunks (> %d); not writing" % (slug, n, MAXCH))
    for k in range(n):
        raw_put("%s%s_%d" % (PREFIX, slug, k), enc[k * CH:(k + 1) * CH])
    raw_put(PREFIX + slug, "%d-%s" % (n, fnv(enc)))


# ---------------------------------------------------------------- formatting
def fmt12(hm):
    try:
        h, m = [int(x) for x in (hm or "").split(":")[:2]]
        return "%d:%02d %s" % ((h + 11) % 12 + 1, m, "AM" if h < 12 else "PM")
    except Exception:
        return hm or ""


def describe(x):
    d = x.get("d") or {}
    k = x.get("k")
    if k == "room":
        rm = ROOMS.get(d.get("rm"), {}).get("label", d.get("rm") or "?")
        w = ", ".join(NAME.get(s, s) for s in d.get("w") or []) or "solo"
        return "%s  with: %s" % (rm, w)
    if k == "flight":
        if d.get("same"):
            return "GROUP FLIGHT (Frontier BOS 11:08 -> SJU 4:13 PM Sat; back SJU 6:54 AM Fri)"
        out = []
        for lbl, leg, verb in (("in ", d.get("a") or {}, "lands"), ("out", d.get("b") or {}, "leaves")):
            if leg.get("n") or leg.get("tm"):
                out.append("%s: %s %s  %s  %s %s" % (lbl, d.get("al", ""), leg.get("n", ""), leg.get("dt", ""), verb, fmt12(leg.get("tm"))))
        return " | ".join(out) or "(empty)"
    if k == "plan":
        di = d.get("dy")
        day = DAYS[di]["date_short"] if isinstance(di, int) and 0 <= di < len(DAYS) else "?"
        return "%s %s: %s%s" % (day, fmt12(d.get("tm")), d.get("n", ""), "  [already on their Days]" if d.get("add") else "")
    if k == "food":
        return "allergies: %s | won't eat: %s" % (d.get("al") or "-", d.get("no") or "-")
    return ""


def conflicts(data):
    out = []
    latest = {}  # slug -> newest pending room msg
    for slug, rec in data.items():
        rooms = [m for m in rec["m"] if m.get("k") == "room" and m.get("s") == "new"]
        distinct = sorted({(m.get("d") or {}).get("rm") for m in rooms if (m.get("d") or {}).get("rm")})
        if len(distinct) > 1:
            out.append("%s requested %d different rooms: %s (the newest counts unless they say otherwise)"
                       % (NAME.get(slug, slug), len(distinct), ", ".join(ROOMS.get(r, {}).get("label", r) for r in distinct)))
        if rooms:
            latest[slug] = max(rooms, key=lambda m: m.get("t", 0))
    by_room = {}
    for slug, m in latest.items():
        rm = (m.get("d") or {}).get("rm")
        if rm:
            by_room.setdefault(rm, []).append((slug, m))
    placed = {}  # person -> rooms they'd end up in
    for rm, reqs in by_room.items():
        info = ROOMS.get(rm, {})
        if len(reqs) > 1:
            out.append("%s: %d requests (%s)" % (info.get("label", rm), len(reqs), ", ".join(NAME.get(s, s) for s, _ in reqs)))
        people = set()
        for s, m in reqs:
            people.add(s)
            people.update((m.get("d") or {}).get("w") or [])
        if info.get("sleeps") and len(people) > info["sleeps"]:
            out.append("%s sleeps %d but %d people are requesting it: %s"
                       % (info.get("label", rm), info["sleeps"], len(people), ", ".join(NAME.get(p, p) for p in sorted(people))))
        if info.get("who"):
            out.append("%s is already assigned (%s) in house.json" % (info.get("label", rm), info["who"]))
        for p in people:
            placed.setdefault(p, set()).add(rm)
    for p, rms in placed.items():
        if len(rms) > 1:
            out.append("%s ends up in %d rooms (own request or named as a roommate): %s"
                       % (NAME.get(p, p), len(rms), ", ".join(ROOMS.get(r, {}).get("label", r) for r in sorted(rms))))
    unknown = [r for r in by_room if r not in ROOMS]
    for r in unknown:
        out.append("unknown room id %s" % r)
    return out


def pull():
    data, errors = {}, []
    for slug, _ in PEOPLE:
        try:
            data[slug] = kv_get(slug)
        except Exception as e:
            errors.append(str(e))
    return data, errors


def report(data, errors, conf):
    total = sum(len(r["m"]) for r in data.values())
    new = sum(1 for r in data.values() for m in r["m"] if m.get("s") == "new")
    print("Tell Griffin inbox — %d messages, %d new, from %d of %d people (%d unreachable)"
          % (total, new, sum(1 for r in data.values() if r["m"]), len(PEOPLE), len(errors)))
    for e in errors:
        print("  ! " + e)
    print()
    print("CONFLICTS" if conf else "CONFLICTS: none")
    for c in conf:
        print("  ⚠ " + c)
    for k in KINDS:
        rows = [(slug, m) for slug, r in data.items() for m in r["m"] if m.get("k") == k]
        if not rows:
            continue
        rows.sort(key=lambda sm: (sm[1].get("s") != "new", sm[1].get("t", 0)))
        print("\n" + KLABEL[k])
        for slug, m in rows:
            when = time.strftime("%b %d %H:%M", time.localtime(m.get("t", 0)))
            st = m.get("s", "new").upper()
            line = "  [%-4s] %-8s %s:%s  %s" % (st, NAME.get(slug, slug), slug, m.get("id"), when)
            print(line)
            dsc = describe(m)
            if dsc:
                print("           " + dsc)
            if m.get("x"):
                print("           \"%s\"" % m["x"])
            rep = data[slug]["r"].get(m.get("id"))
            if rep:
                print("           ↳ Griffin: %s" % rep)


# ---------------------------------------------------------------- writes
def change(slug, fn, write, label):
    before = kv_get(slug)
    trial = json.loads(json.dumps(before))
    if not fn(trial):
        print("  %s: nothing to change" % label)
        return False
    if not write:
        print("  DRY RUN %s → would write %d chars (add --write)" % (label, len(b64e(trial))))
        return True
    # re-read right before writing; apply to the newest copy so nothing sent meanwhile is clobbered
    newest = kv_get(slug)
    fn(newest)
    must_have = {m["id"] for m in newest["m"]}
    kv_put(slug, newest)
    time.sleep(1.0)
    for i in range(4):
        back = kv_get(slug)
        have = {m["id"] for m in back["m"]}
        if must_have <= have and fn(json.loads(json.dumps(back))) is False:
            extra = have - must_have
            # the store occasionally lets a stale write land late; look once more after a pause
            time.sleep(5)
            again = kv_get(slug)
            if fn(json.loads(json.dumps(again))) is not False:
                print("  !! %s: verified, then the store reverted it. Run the same command again." % label)
                return False
            print("  OK %s (verified twice)%s" % (label, " · %d newer message(s) kept" % len(extra) if extra else ""))
            return True
        time.sleep(1.2 * (i + 1))
    print("  !! %s: read-back did not match. Run again." % label)
    return False


def mark(slug, mid, reply, status, write):
    def fn(rec):
        for m in rec["m"]:
            if m.get("id") == mid:
                if m.get("s") == status and rec["r"].get(mid) == reply:
                    return False
                m["s"] = status
                if reply:
                    rec["r"][mid] = reply[:200]
                return True
        raise SystemExit("message %s:%s not found (run the report again)" % (slug, mid))
    return change(slug, fn, write, "%s %s:%s" % (status, slug, mid))


def reset(slug, write):
    def fn(rec):
        if not rec["m"] and not rec["r"] and rec.get("c"):
            return False
        rec["m"] = []
        rec["r"] = {}
        rec["c"] = int(time.time())  # devices drop anything older than this instead of re-pushing it
        return True
    return change(slug, fn, write, "reset %s" % slug)


def main(argv):
    write = "--write" in argv
    force = "--force" in argv
    args = [a for a in argv if a not in ("--write", "--force")]
    acted = False
    i = 0
    while i < len(args):
        a = args[i]
        if a in ("--mark-done", "--note"):
            if i + 1 >= len(args) or ":" not in args[i + 1]:
                raise SystemExit("usage: %s SLUG:ID \"reply\"" % a)
            slug, mid = args[i + 1].split(":", 1)
            reply = args[i + 2] if i + 2 < len(args) and not args[i + 2].startswith("--") else ""
            if slug not in NAME:
                raise SystemExit("unknown slug " + slug)
            mark(slug, mid, reply, "done" if a == "--mark-done" else "note", write)
            acted = True
            i += 3 if reply else 2
            continue
        if a == "--reset":
            slug = args[i + 1]
            if slug not in NAME:
                raise SystemExit("unknown slug " + slug)
            if slug != "griffin" and not force:
                raise SystemExit("refusing to reset someone else's inbox without --force")
            reset(slug, write)
            acted = True
            i += 2
            continue
        i += 1
    if acted:
        return
    data, errors = pull()
    conf = conflicts(data)
    out = {"fetched_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "errors": errors, "conflicts": conf,
           "people": {s: data.get(s) for s, _ in PEOPLE if s in data}}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    if "--json" in args:
        print(json.dumps(out, ensure_ascii=False, indent=1))
    else:
        report(data, errors, conf)
        print("\nWrote %s" % os.path.relpath(OUT, ROOT))


if __name__ == "__main__":
    main(sys.argv[1:])
