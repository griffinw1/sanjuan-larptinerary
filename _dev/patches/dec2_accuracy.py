#!/usr/bin/env python3
"""Dec 2 2026: fixes from research/accuracy_sweep.md (data side). Run once: python3 -I _dev/patches/dec2_accuracy.py
Every replacement asserts it matched, so a second run fails loudly instead of double-applying."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = lambda *a: os.path.join(ROOT, *a)
rd = lambda p: json.load(open(P(*p.split("/")), encoding="utf-8"))
trip, cmp_, det, outf = rd("data/trip.json"), rd("data/compare.json"), rd("data/restaurant_details.json"), rd("data/outfits.json")


def rep(obj, key, old, new):
    v = obj[key]
    assert old in v, (key, old, v[:200])
    obj[key] = v.replace(old, new)


STOP = {s["id"]: s for d in trip["days"] for s in d["stops"]}
ACT = {a["id"]: a for a in trip["activities"]}
BOOK = {b["id"]: b for b in trip["booking"]}
PLACE = {p["id"]: p for p in trip["places"]}
FOOD = {x["name"]: x for g in ("nights", "casual", "nightlife") for x in trip["food"][g]}

# ---------- W2: ATV times. Booking calendar (FareHarbor) slot for Mon Mar 8 = 7:30 AM; tour page text = 8:30 AM + "7 hours" ----------
d2 = trip["days"][2]
d2["intro"] = ("ATV day, <b>if it wins the vote</b>. Tour van from the house, so nobody drives. Be ready at <b>7:30</b>: that's the slot on "
               "their booking calendar for Mar 8 (the tour page text says 8:30, so confirm when booking). The tour runs ~7 hours, so we're back "
               "~2:30–3:30, then dinner and pool + games at the house. New moon tonight.")
s = STOP["s2-leave"]
s["text"] = ("PR As A Local picks up at the house. Their booking calendar shows <b>7:30 AM</b> for Mar 8; the tour page says 8:30, so ask which "
             "applies to Ocean Park (not in their listed pickup zones) when booking. Uber can't pick up inside El Yunque, so don't plan on it out there. "
             "Eat first: lunch is 4–5 hours after pickup. Grab Kasalta to go.")
s = STOP["s2-atv"]
s["text"] = ("Griffin's pick: PR As A Local. ATV at the ranch under El Yunque, a short trail and a rope-swing swimming hole. Cheaper: Campo Rico in "
             "Carolina, 2 hrs, ~$111 each with Ubers. Drivers need a <b>physical license</b>.<br><b>Bring:</b> a <b>Visa or Mastercard</b> for the "
             "damage deposit, swimsuit already on, <b>2 towels each</b>, closed-toe shoes. No hats under the helmet.<br><b>Not paying for ATV?</b> "
             "Stay back: Ocean Park beach, pool, Kasalta. Meet up for dinner.")
s["chips"] = ["~$173 each (PR As A Local)", "16+ to drive", "Visa/MC deposit"]
s = STOP["s2-kiosks"]
s["end"] = "14:30"
s["title"] = "Lunch + Luquillo Beach hour (part of the tour)"
s["text"] = ("After the river swim the tour stops for lunch at a local restaurant (extra, on you), then about an hour at Luquillo Beach. "
             "If it's the beach kiosks instead, some close Mon–Tue. Alcapurrias, bacalaítos, piña coladas.")
s = STOP["s2-home"]
s["time"], s["start"], s["end"] = "2:30", "14:30", "15:30"
s["title"] = "Van back to the house, ~2:30–3:30"
s["text"] = "It's a ~7-hour tour, so the van drops us at the house between ~2:30 and 3:30 depending on the real pickup time. Pool, nap, rinse off the mud."

atv = ACT["atv"]
o = atv["options"][0]
assert o["name"].startswith("Rainforest ATV")
o["price"] = "$160 driver / $135 passenger (1-hr ATV) + 17.5% tax and fees = ~$173 each, 2 per ATV. 2-hr ATV: $210 / $160 on their booking page (~$217 each)"
o["duration"] = "~7 hrs door to door. Booking slot 7:30 AM (tour page says 8:30; confirm)"
o["note"] = ("Van pickup (Old San Juan, Condado, Isla Verde; Ocean Park isn't listed, so confirm), ATV at the ranch under El Yunque, a rope-swing "
             "swimming hole, lunch, then an hour at Luquillo Beach. Back ~2:30–3:30. Lunch and tip are extra. Cap is 13 per slot. Bring a Visa or "
             "Mastercard for the damage deposit and 2 towels each.")
rep(atv, "caveat", "Drivers need a physical driver's license (16+).",
    "Drivers need a physical driver's license (16+). Bring a Visa or Mastercard for the damage deposit, swimsuit on, 2 towels each; no hats under the helmet.")

c = cmp_["activities"]["atv"]["picks"][0]
assert c["name"].startswith("PR As A Local")
c["time"] = "Pickup 7:30 AM (confirm), back ~2:30–3:30"
c["details"].append("Bring a Visa or Mastercard for the damage deposit and 2 towels each (their rules).")

b = BOOK["carabali"]
b["text"] = ("Still a vote; this is what gets booked if it holds. PR As A Local: 12 seats on the rainforest ATV + swim + Luquillo day, ~$2,080, pay in "
             "full, full refund 48+ hrs out. Their booking calendar shows a <b>7:30 AM</b> slot for Mar 8, but the tour page says 8:30 and ~7 hours: "
             "ask which pickup time applies to Ocean Park (not in their listed zones, may cost extra). <b>They cap a slot at 13</b>, so any outside "
             "booking that day locks us out: book early. Tell everyone: Visa/Mastercard for the damage deposit, 2 towels each. If Campo Rico instead: "
             "call (787) 629-0222 (online takes only 4) and book Ubers both ways.")

# ---------- W3: packing (deposit card, towels; the house's towels stay at the house) ----------
pk = trip["packing"]
pk["alert"] = ("Bring <b>reef-safe sunscreen</b> (mineral, no oxybenzone), which boat and snorkel tours expect. <b>ATV day</b> (if it wins): closed-toe "
               "shoes, swimsuit already on, <b>2 towels each</b>, and a <b>Visa or Mastercard</b> for the damage deposit; no hats under the helmet. "
               "<b>Water shoes</b> help at the river swim. Bring a <b>physical driver's license</b> for the ATV and jet skis, and whoever pays for the "
               "jet skis brings the <b>physical card</b> plus matching ID. If you react to poison ivy or oak, wear long pants on the ATV.")
L = {l["id"]: l for l in pk["lists"]}


def swap(lid, old, new):
    it = L[lid]["items"]; i = it.index(old); it[i] = new


swap("beach", "Beach towel (check if the house has them)", "2 old towels (the ATV wants 2 each; the house's towels stay at the house). They're your beach towels too")
swap("adv", "Dry bag", "Dry bag: group item, 2 total. Claim one in the suitcase planner, don't all bring one")
L["adv"]["items"].remove("Cups + ping pong balls (beer pong)")
swap("tech", "Speaker for the pool", "Pool speaker: group item, 2 max. Claim one in the suitcase planner")
swap("docs", "Physical credit card (jet ski payer; forts are card-only)", "Physical credit card (forts are card-only; jet ski payer; Visa/Mastercard for the ATV deposit)")
# C4: one dress term
swap("out", "One dressier outfit for Vianda + Mario Pagán (business casual)", "One dressier outfit for the Sun + Thu dinners (smart casual: no swimwear, no flip-flops)")
G = {g["id"]: g for g in outf["group"]}
G["towel"]["note"] = "The ATV wants 2 towels each, so everyone packs 2 old ones (on the Packing list). The house's towels don't go to a muddy river."
G["cards"]["name"] = "Card game (one)"
G["pong"]["buy"] = "One Amazon order to the house for Sat Mar 6, so nobody else packs or shops for it. Ask the host first; Prime ships to Puerto Rico but can take ~4–7 days."

# ---------- I2: Tuesday pong points at the Amazon order ----------
rep(STOP["s3-chill"], "text", "Grab cups and balls on the first grocery run.", "The pong kit is one Amazon order to the house (Packing tab, group stuff), so nobody shops for it.")

# ---------- I1: Wednesday lunch is Mi Casita ----------
s = STOP["s4-jetski"]
rep(s, "text", "Then lunch at the kiosks down the road.", "Then lunch at Mi Casita Seafood, ~1 km east.")
rep(s, "text", "meet everyone at the kiosks or the beach.", "meet everyone at Mi Casita (~11:45) or the beach.")
rep(STOP["s4-pinones"], "text", "Uber XLs home after (~15 min).", "Uber XLs home after (~10 min).")

# ---------- I6: Ocean Pro (oceanproadventure.com, Dec 2) ----------
J = ACT["jetski"]["options"]
assert J[0]["name"].startswith("Ocean Pro guided") and J[1]["name"].startswith("Ocean Pro freestyle")
rep(J[0], "note", "A guide leads the ride along the coast, with a swim stop.", "A guide leads the ride through the Torrecilla and San José lagoons and under the Teodoro Moscoso bridge.")
rep(J[1], "duration", "Hourly, 9–5", "Every 30 min, 10 AM–5 PM")
jp = {p["name"]: p for p in cmp_["activities"]["jetski"]["picks"]}
f = jp["Ocean Pro freestyle, 30 min"]
f["time"] = "30 min. Every half hour, 10–5"
f["pros"] = [x if x != "Any hour, 9–5" else "Any half hour, 10–5" for x in f["pros"]]
g = jp["Ocean Pro guided tour, 90 min"]
g["line"] = "A guided 90-min ride through the lagoons and under the Moscoso bridge. We already have a guide on ATV day."
g["pros"] = [x if x != "A swim stop" else "Lagoons + under the Moscoso bridge" for x in g["pros"]]

# ---------- I9: airport is ~15 min (routed: 10 km / 15 min) ----------
rep(trip["days"][0], "intro", "Two Uber XLs to the house, ~10 min.", "Two Uber XLs to the house, ~15 min.")
STOP["s0-uber"]["chips"] = ["~15 min" if x == "~10 min" else x for x in STOP["s0-uber"]["chips"]]
rep(STOP["s6-cars"], "text", "~10 min to SJU", "~15 min to SJU")
STOP["s6-cars"]["chips"] = ["~15 min" if x == "~10 min" else x for x in STOP["s6-cars"]["chips"]]
ga = [x for x in trip["getting_around"] if x.get("title") == "Airport, both ways"][0]
rep(ga, "text", "SJU is ~10 minutes from Ocean Park.", "SJU is ~15 minutes from Ocean Park.")
rep(PLACE["sju"], "note", "~10 min from the house.", "~15 min from the house.")

# ---------- I10: shared boat ----------
sb = [p for p in cmp_["activities"]["boat"]["picks"] if p["name"].startswith("Shared boat")][0]
rep(sb, "transport", "Leaves the house ~11:45 for the 1 PM boat", "Leaves the house ~11:15 for the 1 PM boat (check-in is 30–45 min early)")
sb["total"] = 1692

# ---------- S2 / S3 / naming: food nights ----------
v, m = FOOD["Vianda"], FOOD["Mario Pagán"]
rep(v, "text", "Nice night #1, Sunday after Old San Juan.", "Sunday dinner, current plan (the dinner vote is still open). After Old San Juan.")
rep(v, "text", " Backups: Santaella (group prix fixe ~$125 pp, prepaid) or MĀRO (sushi, private room for up to 40; closed Sunday; not ideal since one of us doesn't eat fish).", " No backup picked yet.")
rep(m, "text", "Nice night #2, the farewell.", "Thursday dinner, current plan (the dinner vote is still open). The farewell.")
# I11: official site (cocinaalfondo.com): Wed–Sat 5–10, Sun 5–10, closed Mon–Tue; (787) 469-5527
rep(m, "text", "Backup: Cocina al Fondo (Thu–Sun, call for 12).", "Backup: Cocina al Fondo (Wed–Sun 5–10 PM, call (787) 469-5527 for 12).")
rep(trip["days"][1], "intro", "nice dinner #1 at Vianda", "dinner at Vianda (current plan, up for a vote)")
rep(PLACE["vianda"], "note", "Sun nice dinner #1, private room.", "Sun dinner, current plan (vote open). Private room.")

# ---------- S1: Santaella / Raíces leftovers ----------
rep(det["La Placita de Santurce"], "good_to_know", "Wed after Santaella is quieter", "weeknights are quieter")
det["JungleBird"]["good_to_know"] = "Tiki bar from the La Factoría team on Calle Canals; go before 9, before La Placita fills up."
rep(FOOD["JungleBird"], "text", "From La Factoría's team, across from Santaella.", "From La Factoría's team, on Calle Canals at La Placita.")
det["El Asador"]["good_to_know"] = "An easy Old San Juan group option, but email first since hours aren't posted."

# ---------- I12 / I13: official phones, Club Brava is in Carolina ----------
FOOD["La Alcapurria Quemá"]["phone"] = "(787) 990-9444"          # alcapurriaquema.com
cb = FOOD["Club Brava (Fairmont El San Juan)"]
cb["phone"] = "(787) 345-0077"                                     # fairmont.com Club Brava page
rep(cb, "text", "The 1 AM / 2 AM alcohol cutoff may still apply to non-guests.",
    "It's in Carolina, not San Juan, so San Juan's 1 AM / 2 AM cutoff doesn't apply; Carolina sets its own rules. Ask at the door.")
cb["area"] = "Isla Verde (Carolina)"

# ---------- W4 tail: La Carreta's domain fails TLS → its Google Maps listing (checked Dec 2: 279 C. de la Luna, +1 787-306-9237) ----------
for l in STOP["s1-lunch"]["links"]:
    if l["url"] == "https://www.mercadolacarreta.com/":
        l["url"] = "https://www.google.com/maps/search/?api=1&query=Mercado+La+Carreta+279+Calle+Luna+San+Juan"
        l["label"], l["icon"] = "La Carreta (Google Maps)", "📍"
        break
else:
    raise SystemExit("La Carreta link not found")

# ---------- I8: La Cueva del Mar. Google Maps (Dec 2) puts 1904 C. Loíza at 18.4511951, -66.0575469 = the place pin; fix the research pin ----------
fp = P("research", "food_nightlife.json"); ft = open(fp, encoding="utf-8").read()
OLDC = '"address": "1904 Calle Loíza, San Juan, PR 00911",\n      "lat": 18.4486, "lng": -66.0555, "coords_approx": true,'
assert OLDC in ft, "cueva not found"
ft = ft.replace(OLDC, OLDC.replace('"lat": 18.4486, "lng": -66.0555, "coords_approx": true,', '"lat": 18.4512, "lng": -66.05755,'))

# ---------- I14: Mi Casita gets its own pin letter ----------
assert PLACE["micasita"]["letter"] == "K"
PLACE["micasita"]["letter"] = "Mi"

# ---------- W6: the two vote-open dinners are a range (low/high recomputed from dinnervote.json in the template) ----------
rows = trip["house"]["costs"]["rows"]
for r in rows:
    if r["label"] == "Vianda (Sun)":
        r.update({"label": "Sun dinner (vote open)", "dv": "s", "note": "Cheapest to priciest dinner-vote option: cook it ourselves to Vianda", "low": 25, "high": 160})
    elif r["label"] == "Mario Pagán (Thu)":
        r.update({"label": "Thu dinner (vote open)", "dv": "t", "note": "Cheapest to priciest dinner-vote option: cook it ourselves to Mario Pagán", "low": 25, "high": 170})
assert sum(1 for r in rows if r.get("dv")) == 2

json.dump(trip, open(P("data", "trip.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(cmp_, open(P("data", "compare.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
json.dump(det, open(P("data", "restaurant_details.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(outf, open(P("data", "outfits.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
open(fp, "w", encoding="utf-8").write(ft)
# (+ by hand after the run: cueva place note 14 → 16-min walk, from the re-routed distances.json)
print("ok")
