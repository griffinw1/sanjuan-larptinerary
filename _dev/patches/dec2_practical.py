#!/usr/bin/env python3
"""Dec 2 2026: Griffin's marked-up shortlist (bar cutoff, dinner prices, cruise Sunday, help + groceries,
data bugs, cost card, book-it owners, airport tips, rain day / tonight notes / Piñones lunch).
Edits data/trip.json, data/compare.json, data/restaurant_details.json in place (same formatting).
Run once from the repo root: python3 -I _dev/patches/dec2_practical.py
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = lambda *a: os.path.join(ROOT, *a)
trip = json.load(open(P("data", "trip.json"), encoding="utf-8"))
cmp_ = json.load(open(P("data", "compare.json"), encoding="utf-8"))
det = json.load(open(P("data", "restaurant_details.json"), encoding="utf-8"))
assert not trip.get("rain"), "already applied"

D = trip["days"]


def stop(sid):
    for d in D:
        for s in d["stops"]:
            if s["id"] == sid:
                return s
    raise KeyError(sid)


def place(pid):
    for p in trip["places"]:
        if p["id"] == pid:
            return p
    raise KeyError(pid)


CUTOFF = "San Juan law: no alcohol sales after 1 AM Sun–Thu, 2 AM Fri–Sat"

# ---------------- Day 0 (Sat) ----------------
s = stop("s0-fly")
s["time"] = "12:08"
s["text"] = ("Leaves Boston <b>11:08 AM Boston time</b> (12:08 here: Puerto Rico is an hour ahead of Boston this week). "
             "Lands 4:13 PM local. <b>Not booked yet</b>: everyone buys their own seat. Checked bags are ~$100, which is highway robbery.")
s["chips"] = ["11:08 AM Boston time", "4h 5m", "~$518 w/ bundle"]

s = stop("s0-uber")
s["title"] = "Uber XLs to Ocean Park"
s["text"] = ("Frontier uses Terminal B/C. <b>Ignore anyone inside the terminal offering rides.</b> Uber pickup is wherever the app "
             "sends you (follow the rideshare signs), not the curb. <b>Two different people each order one XL</b> at the same time; match "
             "the plate before you get in. XL cargo space varies by car, so if the bags don't fit, split into <b>3 cars</b> "
             "(text the driver first). Backup: the taxi turístico line outside; agree the fare before you get in. "
             "This assumes everyone's on the same flight; if not, whoever lands first waits or goes ahead with Noah's door code.")
s["chips"] = ["~10 min", "~$15–25 per car", "Terminal B/C"]

s = stop("s0-house")
s["text"] = ("Check-in after 4:00 PM. The house is 2157 Calle Loíza. Noah has the door code in the Airbnb app. Pick beds, pool, "
             "sunset ~6:35. <b>Stock-up run:</b> 2–3 people take an Uber XL to SuperMax De Diego (24 h, 6 min) for the beer, rum and "
             "breakfast stuff, and an XL back; everyone else walks to Supermercados Plaza Loíza (5 min, till 9 PM) for ice and "
             "snacks. Details on the House tab under <b>Groceries</b>. Stores stop selling alcohol at 2 AM tonight, 1 AM Sun–Thu.<br>"
             "<b>Dinner, pick up or deliver:</b> Kasalta (14-min walk, sandwiches and pastries, open till ~9), La Cueva del Mar takeout "
             "(mofongo to go, Calle Loíza, call (787) 726-8700), Si No Corro pizza (Calle Loíza 1917, check hours), Acapulco Taquería "
             "(Calle Loíza, to-go), or Uber Eats to the house.")

s = stop("s0-out")
s["text"] = ("Options: El Tap (beer, walkable on Calle Loíza), then La Placita, the market square that turns into a street party Thu–Sat. "
             "No cover. <b>Uber to La Placita (6 min), don't walk it at night.</b> Bars stop selling at <b>2 AM</b> on Saturday (" + CUTOFF + ")."
             "<br><b>What's good tonight:</b> Saturday is La Placita's biggest night; it peaks midnight–2 AM.")
s["chips"] = ["No cover", "Walk or Uber", "Last call 2 AM"]

# ---------------- Day 1 (Sun, Old San Juan) ----------------
d = D[1]
d["intro"] = ("15 min away. <b>4 cruise ships are in port Sunday (~9,000 people, per a cruise tracker)</b>, so we're at El Morro when it "
              "opens at 9, before the tour buses. Then the walk downhill through town, lunch, San Cristóbal, a pool break and pregame at "
              "the house, nice dinner #1 at Vianda and Sunday salsa. <b>The forts are definite; a private guide for the walk is a vote.</b>")
d["glance"] = "El Morro at 9 (cruise ships), the walk, lunch, pool + pregame, private room at Vianda, salsa at La Factoría."
s = stop("s1-kasalta")
s["time"] = "7:45"
s["end"] = "08:30"
s["text"] = "Ocean Park bakery, opens 7. Mallorca with ham and cheese, café con leche. Counter service, handles 12 fine. Eat fast: Ubers at 8:30."
s = stop("s1-morro")
s["time"] = "9:00"
s["end"] = "11:00"
s["text"] = ("Two Uber XLs at 8:30 (~$20–32 per car). <b>4 cruise ships in port Sunday (~9,000 people): be at El Morro when it opens at 9.</b> "
             "(Ship count from CruiseMapper, a cruise tracker, not the port; schedules change.) NPS hours are 9 AM–5 PM daily. "
             "If the guide wins the vote, they meet us here. $10 covers <b>both</b> forts for 24 hours. <b>Card or contactless only, no cash.</b> "
             "~2 hrs.")
s["chips"] = ["$10 both forts", "Card only", "Opens 9 AM", "~2 hrs"]
s = stop("s1-walk")
s["time"] = "11:00"
s["end"] = "12:30"
s["text"] = ("Downhill from El Morro: Capilla del Cristo, Calle Fortaleza (umbrellas if they're up), the La Perla overlook, Paseo de la "
             "Princesa. Cruise crowds peak late morning, so expect company on Fortaleza. <b>Vote:</b> a private guide for this (~$288+ for the "
             "group, ~$25–35 each, plus tip), or walk it ourselves for free. Ends right at lunch.")
s = stop("s1-lunch")
s["time"] = "12:30"
s["end"] = "13:45"
s["text"] = s["text"].replace("It closes at 3 PM on Sunday (one listing says 5), so lunch at 1:30 is the latest we should go.",
                              "It closes at 3 PM on Sunday (one listing says 5), so 12:30 is comfortable.")
s = stop("s1-sancris")
s["time"] = "2:00"
s["end"] = "15:15"
s["text"] = "The bigger fort. Same $10 ticket from the morning. Tunnels and sentry boxes. Closes at 5; the first ship (Norwegian Prima) sails at 4."
s = stop("s1-pool")
s["time"] = "3:30"
s["text"] = "Uber home, nap, pool. Sunset ~6:35 PM. Drinks at the house from ~6:30, then Ubers to Vianda at ~7:10 (10 min)."
s = stop("s1-dinner")
s["text"] = ("Our own room for 12 (it seats up to 14) with a set menu from the chef. Puerto Rican produce, European cooking. Sunday "
             "dinner after the forts; Uber to La Factoría after (~10 min). <b>~$145–160 pp all-in</b> with wine: their 2026 private-dining "
             "menu is $75–95 pp, then 7% tax on food, 11.5% on alcohol and a 20% service charge. <b>The 20% service charge is already on "
             "the bill: don't tip again.</b> The room is booked through their private-events form, not Resy.")
s["chips"] = ["Private room", "~$145–160 pp all-in", "Santurce"]
s["photo_caption"] = "Mofongo, the Puerto Rican staple"
s = stop("s1-factoria")
s["end"] = "01:00"
s["text"] = ("<b>Sunday: La Factoría</b> in Old San Juan, live salsa in the back room, no cover. Uber straight from Vianda (~10 min) so "
             "we beat the line, which gets long later. La Placita is dead on Sundays. El Batey (dive bar) is a few blocks over if it's "
             "open. <b>Bars stop selling at 1 AM</b> (" + CUTOFF + "), so it's a 1 AM night. Ubers home from there."
             "<br><b>What's good tonight:</b> Sunday is salsa night at La Factoría. La Vergüenza has street bomba, plena and salsa on "
             "Sundays (older guides, check their Instagram).")
s["chips"] = ["No cover", "Dancing", "Last call 1 AM"]

# ---------------- Day 2 (Mon, ATV) ----------------
d = D[2]
d["intro"] = ("ATV day, <b>if it wins the vote</b>. A tour van picks us up at the house at 7:30, so nobody drives. The operator runs it "
              "7:30 AM–2:30 PM door to door, so we're back ~2:30, then dinner and pool + games at the house. New moon tonight.")
s = stop("s2-atv")
s["text"] = ("Griffin's pick: PR As A Local. ATV at the ranch under El Yunque and a rope-swing swimming hole; the van picks us up "
             "(confirm Ocean Park). Cheaper: Campo Rico in Carolina, 2 hrs, ~$111 each with Ubers. Drivers need a <b>physical license</b>."
             "<br><b>Not paying for ATV?</b> Stay back: Ocean Park beach, pool, Kasalta. Meet up for dinner.")
s = stop("s2-kiosks")
s["title"] = "Luquillo Beach hour + lunch (part of the tour)"
s["text"] = ("The tour's last stop: an hour at Luquillo Beach. Lunch is extra and on you (the tour stops at a restaurant; the beach "
             "kiosks are next door if it's those). Some kiosks close Mon–Tue. Alcapurrias, bacalaítos, piña coladas.")
s["chips"] = ["~$12–25 pp", "Part of the tour"]
s = stop("s2-home")
s["time"] = "1:45"
s["start"] = "13:45"
s["end"] = "14:30"
s["title"] = "Van back to the house, ~2:30"
s["text"] = "The tour van drops us at the house around 2:30. Pool, nap, rinse off the mud."

# ---------------- Day 4 (Wed, beach) ----------------
d = D[4]
d["intro"] = ("Beach day. Jet skis at 10 for whoever's in, alcapurrias in Piñones after, then the beach and the pool. No big dinner "
              "tonight: eat cheap near the house, then La Placita. Bars stop at 1 tonight.")
d["glance"] = "Jet skis, Piñones kiosk lunch, beach and pool. Cheap dinner, then La Placita till 1."
s = stop("s4-jetski")
s["text"] = ("First thing, while the water is calm; the wind picks up in the afternoon. Ocean Pro freestyle at 10 AM from Boca de "
             "Cangrejos in Piñones, ~10 min by Uber. No guide, we already have one on ATV day. 30 min, two per ski, or ride solo and "
             "pay double. 60 min is ~$132 each with 2 per ski. Driver 18+ with a physical ID. Then lunch at the kiosks down the road."
             "<br><b>Skipping jet skis?</b> Sleep in and meet everyone at the kiosks or the beach.")
new = {"id": "s4-pinones", "time": "11:45", "end": "12:45", "cat": "meal",
       "title": "Lunch: Kiosko El Boricua, Piñones",
       "text": ("Uber ~5 min east along PR-187 from the jet ski dock. Crab and lobster alcapurrias made to order, bacalaítos, cold "
                "drinks. Roadside kiosk, so expect a line; it's shorter on a weekday. Hours aren't posted anywhere, so check Google Maps "
                "that morning. Kiosko La Comay is nearby if the line's silly. Uber XLs home after (~15 min)."),
       "chips": ["~$10–20 pp", "Piñones", "Walk-up"],
       "links": [{"url": "https://www.google.com/maps/search/?api=1&query=Kiosko+El+Boricua+Pi%C3%B1ones+Lo%C3%ADza",
                  "label": "Kiosko El Boricua", "icon": "📍"},
                 {"url": "https://theinfatuation.com/san-juan/reviews/kiosko-el-boricua", "label": "Review", "icon": "↗"}]}
st = D[4]["stops"]
st.insert([x["id"] for x in st].index("s4-jetski") + 1, new)
s = stop("s4-beach")
s["time"] = "1:15"
s["start"] = "13:15"
s["text"] = s["text"].replace("so bring food and drinks from Kasalta or Pinky's", "so bring drinks from the house or snacks from Kasalta or Pinky's")
s = stop("s4-bars")
s["end"] = "01:00"
s["text"] = ("Options: JungleBird (tiki), La Placita, El Tap, Furtivo (speakeasy). All ten minutes or less from the house. "
             "JungleBird's hours are listed three different ways, so check their Instagram that day. <b>Last call 1 AM, it's the law</b> "
             "(" + CUTOFF + ")."
             "<br><b>What's good tonight:</b> Wednesday is quiet. Get to JungleBird before 9 to skip the waitlist, then La Placita, which "
             "has karaoke on its edge on weeknights (older guides).")
s["chips"] = ["Walk or Uber", "Last call 1 AM"]

# ---------------- Day 5 (Thu) ----------------
d = D[5]
d["intro"] = ("Last full day. Pack in the afternoon, sunset drinks in Condado, Mario Pagán at 8, then the last night out. Bars stop "
              "serving at 1 AM tonight; after that it's the house. The cars come at 4:30 AM. If Tuesday's boat got cancelled, this "
              "morning is the backup.")
s = stop("s5-dinner")
s["text"] = ("Farewell dinner. Puerto Rican chef Mario Pagán, private dining room in Condado. <b>~$140–170 pp all-in</b> with drinks "
             "(an estimate: they don't publish room prices or their large-party service charge, so ask when booking). Expect ~20% "
             "service on a bill for 12: <b>if it's already on the bill, don't tip again.</b> Book the room by phone or their contact "
             "form, not online. 8 PM, then the last night out.")
s["chips"] = ["Private room", "~$140–170 pp all-in", "Condado"]
s["links"] = [{"url": "https://www.mariopagan.com/mprestaurants", "label": "Website", "icon": "🌐"},
              {"url": "tel:+17875226444", "label": "(787) 522-6444", "icon": "📞"},
              {"url": "https://mariopaganrest.com/contacto/", "label": "Contact form", "icon": "✉️"}]
s = stop("s5-bed")
s["end"] = "01:00"
s["text"] = ("Uber from Mario Pagán to La Placita (~10 min). <b>Bars stop at 1 AM; after that it's the house (or a Condado hotel bar if "
             "they'll serve you).</b> " + CUTOFF + "; hotel and casino bars may be exempt, but only for their own guests, so don't count "
             "on getting served after 1. Stores stop at 1 too, so buy house drinks earlier. Bags packed before you go out; Uber XLs "
             "leave at 4:30. Or just sleep."
             "<br><b>What's good tonight:</b> Thursday is La Placita's live plena and salsa night. It peaks 11 PM–1 AM, which ends right "
             "at last call.")
s["chips"] = ["Last call 1 AM", "Cars at 4:30 AM"]

# ---------------- Day 6 (Fri) ----------------
d = D[6]
d["intro"] = ("Out the door at 4:30 AM for the 6:54 flight. Check in on the Frontier app Thursday night. Nobody will be pleasant and "
              "that's fine.")
s = stop("s6-alarm")
s["text"] = ("Follow the host's checkout notes for keys and the door. Last sweep for chargers and IDs. <b>Leave any fresh fruit, "
             "plants and flowers at the house</b>: they won't get through the USDA bag check.")
s = stop("s6-cars")
s["title"] = "Two reserved Uber XLs"
s["text"] = ("<b>Two different people each reserve one XL</b> on Thursday night (one account can't reliably hold two). ~10 min to SJU, "
             "there by ~4:45–5:00. <b>Every bag goes through a USDA agricultural inspection before TSA</b> (no fresh fruit, plants, "
             "flowers or soil), so join that line first. <b>Frontier closes check-in 60 min before departure (5:54 AM)</b>: check in on "
             "the app the night before and don't plan on the counter. Backup: the taxi turístico line.")
s["chips"] = ["~10 min", "Reserved", "Check-in closes 5:54"]
s = stop("s6-fly")
s["text"] = "Nonstop, 4h 19m. Lands Boston 10:13 AM. <b>Not booked yet.</b>"

# ---------------- flights + getting around ----------------
F = trip["flights"]
F["lead"] = ("Same Frontier nonstops for everyone. Found, not booked. <b>Buy your own seat by Fri Dec 11</b> unless the group rate "
             "comes through first.").replace("<b>", "").replace("</b>", "")
F["tips"][0] = ("<b>Maddie and Reyna asked Frontier about a group deal.</b> If nothing comes back, everyone buys their own seat <b>by "
                "Fri Dec 11</b>. Fares were ~$518 (Expedia) and ~$550 realistically.")
F["tips"].insert(4, ("<b>Landing at SJU:</b> Frontier uses Terminal B/C. Ignore anyone inside offering rides. Two different people each "
                     "order one Uber XL; follow the app to the rideshare pickup, match the plate, and be ready to split into 3 cars if the "
                     "bags don't fit. Backup: the taxi turístico line (agree the fare first)."))
F["tips"].insert(5, ("<b>Flying home Fri:</b> every bag goes through a USDA agricultural inspection before TSA (no fresh fruit, plants or "
                     "flowers). Frontier closes check-in 60 min before departure, so check in on the app Thursday night. Two different "
                     "people each reserve one XL for 4:30 AM."))

G = trip["getting_around"]
for g in G:
    if g["title"] == "Airport, both ways":
        g["text"] = ("SJU is ~10 minutes from Ocean Park. <b>Arrival:</b> Frontier is Terminal B/C. Ignore ride offers inside the terminal; "
                     "two different people each order one XL and follow the app to the rideshare pickup. Bags won't fit? Go to 3 cars. "
                     "<b>Fri Mar 12:</b> two people each reserve one XL Thursday night for 4:30 AM, at the airport by ~5:00. USDA bag check "
                     "comes before TSA, and Frontier closes check-in at 5:54. Taxi turístico minivans are the backup; confirm the fare "
                     "first, since Ocean Park is between fixed zones.")
G.insert(2, {"title": "Alcohol hours",
             "text": ("San Juan's Public Order Code: <b>no alcohol sales after 1 AM Sun–Thu, 2 AM Fri–Sat</b>, in bars and stores. That's "
                      "Sun, Wed and Thu at 1, Sat at 2. Hotel and casino bars may be exempt, but only for their own guests. Bars don't "
                      "have to close; they just stop selling.")})

# ---------------- food ----------------
FD = trip["food"]
for n in FD["nights"]:
    if n["name"] == "Vianda":
        n["price"] = "~$145–160 pp all-in"
        n["text"] = ("Nice night #1, Sunday after Old San Juan. Private dining room for up to 14 with a chef-designed menu. Book the room "
                     "through their private-events form. ~$145–160 pp with wine, tax and the 20% service charge: <b>the 20% is already on "
                     "the bill, don't tip again.</b> Backups: Santaella (group prix fixe ~$125 pp, prepaid) or MĀRO (sushi, private room "
                     "for up to 40; closed Sunday; not ideal since one of us doesn't eat fish).")
    if n["name"] == "Mario Pagán":
        n["price"] = "~$140–170 pp all-in"
        n["text"] = ("Nice night #2, the farewell. Private dining room; call or use their contact form to book it (not online). 8 PM, then "
                     "the last night out. ~$140–170 pp all-in is an estimate; expect ~20% service on the bill: <b>if it's there, don't tip "
                     "again.</b> Backup: Cocina al Fondo (Thu–Sun, call for 12).")
        n["book_url"] = "https://mariopaganrest.com/contacto/"
        n["book_label"] = "Contact form"
FD["casual"] = [c for c in FD["casual"] if not c["name"].startswith("Numero Uno")]
for c in FD["nightlife"]:
    if c["name"] == "JungleBird":
        c["text"] = ("From La Factoría's team, across from Santaella. Hours are listed three different ways (likely Wed–Sat, maybe Tue), "
                     "so check their Instagram the day of. Go before 9 to skip the waitlist.")
    if c["name"].startswith("Club Brava"):
        c["text"] += " The 1 AM / 2 AM alcohol cutoff may still apply to non-guests."

# ---------------- packing ----------------
PK = trip["packing"]
PK["alert"] = ("Bring <b>reef-safe sunscreen</b> (mineral, no oxybenzone), which boat and snorkel tours expect. <b>Closed-toe shoes</b> "
               "are required for ATVs. <b>Water shoes</b> help at the river swim. Bring a <b>physical driver's license</b> for the ATV and "
               "jet skis, and whoever pays for the jet skis brings the <b>physical card</b> plus matching ID. If you react to poison ivy or "
               "oak, wear long pants on the ATV.")
for l in PK["lists"]:
    l["items"] = [{"One dressier outfit for Santaella": "One dressier outfit for Vianda + Mario Pagán (business casual)",
                   "Physical credit card (Carabalí, forts are card-only)": "Physical credit card (jet ski payer; forts are card-only)",
                   "Beach towel (check if the house has them)": "Beach towel (check if the house has them)"}.get(i, i) for i in l["items"]]

# ---------------- booking ----------------
B = {b["id"]: b for b in trip["booking"]}
b = B["flights"]
b.update(when="Book by Fri Dec 11", owner="Griffin",
         text=("Frontier nonstops: BOS 11:08 AM → SJU 4:13 PM Sat Mar 6, and SJU 6:54 AM → BOS 10:13 AM Fri Mar 12. Get the Economy "
               "Bundle for the carry-on. Everyone buys their own seat <b>by Fri Dec 11</b> unless Maddie and Reyna's group ask comes back "
               "first. Griffin chases; post your flight number in the chat."))
B["realid"]["text"] = ("PR is domestic, but you need a REAL ID-compliant license or a passport to fly. ATV and jet ski drivers also need "
                       "their <b>physical</b> license.")
b = B["oldsjguide"]
b.update(title="Book the Old San Juan guide (Sun Mar 7)", when="Book by Fri Jan 15", owner="Griffin", who="griffin", urgency="soon",
         text=("Still a vote; this is what gets booked if it holds. Private walking guide for all 12, Sun Mar 7, meeting at El Morro "
               "at <b>9 AM</b> when it opens (4 cruise ships in port that day) for ~2–3 hrs: the fort, then the walk down to lunch. "
               "~$288+ for the group (~$25–35 each), plus tip. Priced per group, not per person. Confirm they work Sunday."))
b = B["fajardo"]
b.update(title="Book the catamaran (Tue Mar 9)", when="Book by Fri Dec 18 · full refund until Feb 23", owner="Griffin", who="griffin",
         urgency="now",
         text=("Still a vote; this is what gets booked if it holds. Eco Isleño (East Island) private catamaran to Icacos, Tue Mar 9, ask to "
               "hold Thu Mar 11 as the rain date. $2,583 for 12, plus their van ($525 + fees, ~$557 for the group, round trip from the "
               "house). ~$3,140 total. One charter a day, so book well before the refund deadline. <b>Full refund until Feb 23</b> (14 days "
               "out). When booking, add the van and confirm Ocean Park pickup, round trip."))
b = B["carabali"]
b.update(title="Book the ATV (Mon Mar 8)", when="Book by Fri Dec 18", owner="Griffin", who="griffin", urgency="now",
         text=("Still a vote; this is what gets booked if it holds. PR As A Local: 12 seats on the 7:30 AM rainforest ATV + swim + Luquillo "
               "day, 7:30 AM–2:30 PM door to door, ~$2,080, pay in full, full refund 48+ hrs out. <b>They cap a slot at 13</b>, so any "
               "outside booking that day locks us out: book early. Ask them to confirm van pickup in Ocean Park (not in their listed "
               "zones, may cost extra). If Campo Rico instead: call (787) 629-0222 (online takes only 4) and book Ubers both ways."))
b = B["jetski"]
b.update(title="Book jet skis (Wed Mar 10, 10 AM)", when="Call to hold by Dec 18 · online opens ~Feb 8", owner="Griffin", who="griffin",
         urgency="soon",
         text=("Still a vote; this is what gets booked if it holds. Ocean Pro freestyle, Wed Mar 10, 10 AM, Piñones. Get a headcount first "
               "(2 per ski). March isn't online yet (opens ~Feb 8), so call +1 787 399 1446 to hold it now, then book online the day it "
               "opens. Drivers 18+ with a physical ID; the payer's card + matching ID at check-in."))
b = B["cancel"]
b.update(owner="Griffin", who="griffin", when="Feb 20, 2027",
         text=("Free cancellation on the house ends <b>Feb 20, 2027</b>. After that the $4,794 is locked in. Noah booked it; Griffin "
               "makes sure nobody's backing out before then."))
B["nicedinners"]["text"] = ("Vianda, Sun Mar 7 (private-events form, room for up to 14, ~$145–160 pp all-in) and Mario Pagán, Thu Mar 11 "
                            "at 8 PM (call (787) 522-6444 or their contact form, ~$140–170 pp all-in, estimate). Ask both about a set menu, "
                            "the deposit and the service charge.")
B["airport"].update(title="Reserve 2 Uber XLs for Fri 4:30 AM",
                    text=("Two different people each reserve one XL on Thursday evening for the 6:54 AM flight, and everyone checks in "
                          "on the Frontier app. Backup: a taxi minivan."))
B["vote"]["text"] = ("In / Maybe / Pass on the guide, boat, jet skis and ATV. The booking deadlines below don't wait, so vote now.")
trip["booking"] = [x for x in trip["booking"] if x["id"] != "cars"]  # merged into carabali / fajardo

# ---------------- activities ----------------
A = {a["id"]: a for a in trip["activities"]}
A["oldsj"]["caveat"] = ("The forts take card or contactless only, no cash. NPS hours are 9 AM–5 PM daily. 4 cruise ships are in port "
                        "Sunday (per a cruise tracker), so be at El Morro when it opens.")
for o in A["oldsj"]["options"]:
    if o["name"].startswith("Private guided walk"):
        o["note"] = o["note"].replace("Confirm Sunday availability", "Meet at El Morro at 9. Confirm Sunday availability")
for o in A["jetski"]["options"]:
    if o["name"].startswith("Ocean Pro guided"):
        o["note"] += " Same $225 per ski as 60 min of freestyle, but 90 min with a guide."
A["atv"]["options"][0]["note"] = ("Van pickup (Old San Juan, Condado, Isla Verde; Ocean Park isn't listed, so confirm), ATV at the ranch "
                                  "under El Yunque, a rope-swing swimming hole, then an hour at Luquillo Beach. Back ~2:30. Lunch and tip "
                                  "are extra. Cap is 13 per slot.")

# ---------------- places (map pins) ----------------
place("vianda").update(note="Sun nice dinner #1, private room.", day="d1")
place("barbosa")["note"] = "The Ocean Park beach: walk up Av. Las Américas past Parque Barbosa, ~9 min from the house."
place("cueva")["note"] = "Takeout option on arrival night (Sat). Criollo seafood on Calle Loíza, 14-min walk."
place("kiosks")["note"] = "Luquillo beach kiosks, next to the ATV tour's beach hour on Monday. Some close Mon–Tue."
place("carabali").update(name="ATV ranch (approx.)", short="ATV ranch",
                         note="PR As A Local's ranch under El Yunque. They don't publish the exact spot, so this pin is approximate. Van pickup from the house (up for a vote).")
j = place("islaverde")
j.update(id="jetskis", name="Ocean Pro jet skis (Boca de Cangrejos)", short="Jet skis", lat=18.45534, lng=-65.99388,
         note="Ocean Pro's dock at Boca de Cangrejos, Piñones (not Isla Verde beach). ~10 min by Uber (up for a vote).")
trip["places"] = [p for p in trip["places"] if p["id"] not in ("raices", "yokahu")]
trip["places"].append({"id": "elboricua", "name": "Kiosko El Boricua", "short": "El Boricua", "lat": 18.45125, "lng": -65.96016,
                       "cat": "food", "letter": "K", "note": "Wed lunch after jet skis: crab and lobster alcapurrias, Piñones (PR-187, km 7.9).",
                       "day": "d4", "zoom": 15})

# ---------------- house: money, costs, help, groceries ----------------
H = trip["house"]
H["notes"] = [n for n in H["notes"]]  # quiet hours untouched (Griffin crossed that out)
H["costs"] = {
    "lead": "Per person, from the prices on this site. Activities are votes, so the total moves with what you pick.",
    "rows": [
        {"g": "core", "label": "House share", "note": "$4,794 ÷ 12, owed to Noah", "low": 399.5, "high": 399.5},
        {"g": "core", "label": "Flights", "note": "Frontier with the Economy Bundle; add ~$100 if you check a bag", "low": 518, "high": 550},
        {"g": "core", "label": "The forts", "note": "Both forts, 24 hrs, card only", "low": 10, "high": 10},
        {"g": "core", "label": "Vianda (Sun)", "note": "All-in: tax + 20% service already on the bill", "low": 145, "high": 160},
        {"g": "core", "label": "Mario Pagán (Thu)", "note": "All-in estimate; ask about their service charge", "low": 140, "high": 170},
        {"g": "core", "label": "Ubers all week", "note": "Your share of the XLs: airport, Old SJ, nights out", "low": 40, "high": 60},
        {"g": "core", "label": "Other meals", "note": "Breakfasts, lunches, the cheap dinners", "low": 200, "high": 270},
        {"g": "core", "label": "Drinks", "note": "House stock + 4 nights out", "low": 170, "high": 340},
        {"g": "pick", "label": "Old San Juan guide", "note": "Private guide, ~$288+ for the group, plus tip", "low": 25, "high": 35},
        {"g": "pick", "label": "ATV (PR As A Local)", "note": "1-hr ATV, 2 per ATV, van pickup included; lunch extra", "low": 173, "high": 173},
        {"g": "pick", "label": "Private catamaran (Eco Isleño)", "note": "$2,583 ÷ 12; open bar, lunch, tip included", "low": 215, "high": 215},
        {"g": "pick", "label": "The van to Fajardo", "note": "East Island, ~$557 ÷ 12, round trip", "low": 46, "high": 46},
        {"g": "pick", "label": "Jet skis, 30 min", "note": "~$71 (2 per ski) + ~$6 Ubers there and back", "low": 77, "high": 77},
        {"g": "alt", "label": "Shared catamaran instead", "note": "East Island half-day, + the same van", "low": 141, "high": 141},
        {"g": "alt", "label": "Campo Rico ATV instead", "note": "2-hr ATV, Ubers included", "low": 111, "high": 111},
        {"g": "alt", "label": "Jet skis, 60 min or the guided 90", "note": "~$132 + Ubers", "low": 138, "high": 138},
        {"g": "alt", "label": "Walk Old San Juan without a guide", "note": "", "low": 0, "high": 0},
    ],
    "foot": ("Private boat price assumes all 12 go; at 8 people it's ~$392 each with the van. Estimates, not quotes. Money: Noah for the "
             "house, Splitwise for everything else.")
}
core = [sum(r[k] for r in H["costs"]["rows"] if r["g"] == "core") for k in ("low", "high")]
allp = [sum(r[k] for r in H["costs"]["rows"] if r["g"] in ("core", "pick")) for k in ("low", "high")]
r50 = lambda x: int(round(x / 50.0) * 50)
for m in H["money"]:
    if m[0] == "Rough total per person":
        m[0] = "All in, per person"
        m[1] = "~$%s–%s if you do everything, ~$%s–%s if you skip every paid activity (itemized below)" % (
            format(r50(allp[0]), ","), format(r50(allp[1]), ","), format(r50(core[0]), ","), format(r50(core[1]), ","))
print("totals: everything", allp, "bare", core)

GM = "https://www.google.com/maps/search/?api=1&query="
H["emergency"] = {
    "id": "helpCard",
    "title": "If something goes wrong",
    "lead": "<div class=\"big911\"><a href=\"tel:911\">911</a><span>Police, fire, ambulance. Works island-wide, same as home.</span></div>",
    "items": [
        {"icon": "🏥", "name": "ER: Ashford Presbyterian (\"El Presby\")",
         "text": "1451 Ashford Ave, Condado. ~5 min by car. 24-hour ER. Main line (787) 721-2160.",
         "links": [{"url": "tel:+17877212160", "label": "(787) 721-2160", "icon": "📞"},
                   {"url": GM + "Ashford+Presbyterian+Community+Hospital+1451+Ashford+Ave+San+Juan", "label": "Map", "icon": "📍"}]},
        {"icon": "💊", "name": "Pharmacy: Walgreens, 1963 Calle Loíza",
         "text": "~13-min walk west on Calle Loíza. The store is open 24 h; the pharmacy counter is ~9 AM–8 PM (third-party listing, call to check).",
         "links": [{"url": "tel:+17877280033", "label": "(787) 728-0033", "icon": "📞"},
                   {"url": GM + "Walgreens+1963+Calle+Loiza+San+Juan", "label": "Map", "icon": "📍"}]},
        {"icon": "👮", "name": "Police, not an emergency",
         "text": "Puerto Rico Police: (787) 343-2020, for a theft or a fender-bender. Unverified: from travel guides, not the police site.",
         "links": [{"url": "tel:+17873432020", "label": "(787) 343-2020", "icon": "📞"}]},
        {"icon": "🌊", "name": "Rip currents",
         "text": ("Check the NWS San Juan rip current risk before the beach (Wed/Thu). High risk or a red flag = pool day. There don't seem "
                  "to be lifeguards at Ocean Park. Caught in one: swim parallel to the shore, then in. Nobody swims drunk or after dark."),
         "links": [{"url": "https://www.weather.gov/beach/sju", "label": "NWS surf + rip currents", "icon": "🌊"}]},
    ],
    "foot": "Bring your insurance card. No consulate needed: it's the US. ER and pharmacy details are from directory listings (checked Dec 2), not the hospital's own site."
}
H["groceries"] = {
    "id": "grocCard",
    "title": "Groceries + supplies (no car)",
    "lead": "Everything near the house, and how it gets back without a car. Alcohol sales stop at 1 AM Sun–Thu, 2 AM Fri–Sat, stores included.",
    "items": [
        {"icon": "🛒", "name": "Supermercados Plaza Loíza",
         "text": "2253 Calle Loíza. <b>5-min walk</b> (400 m, flat). Mon–Sat 7 AM–9 PM, Sun 7 AM–8 PM. Real supermarket with a meat and seafood counter; beer and rum on the shelves (likely, not confirmed).",
         "links": [{"url": GM + "Supermercados+Plaza+Loiza+2253+Calle+Loiza+San+Juan", "label": "Map", "icon": "📍"},
                   {"url": "https://plazaloiza.com/", "label": "Website", "icon": "🌐"}]},
        {"icon": "🍾", "name": "Woops Minimart (liquor + convenience)",
         "text": "Calle Loíza at Tapia. <b>8-min walk.</b> Until midnight. Small, pricier; the after-9 PM beer and ice run.",
         "links": [{"url": GM + "Woops+Minimart+2026+Calle+Loiza+San+Juan", "label": "Map", "icon": "📍"}]},
        {"icon": "🧊", "name": "Walgreens Calle Loíza",
         "text": "<b>13-min walk.</b> Open 24 h. Ice, mixers, snacks, sunscreen at any hour. Not a real grocery.",
         "links": [{"url": GM + "Walgreens+1963+Calle+Loiza+San+Juan", "label": "Map", "icon": "📍"}]},
        {"icon": "🏬", "name": "SuperMax De Diego (Condado): the big store",
         "text": "114 Av. José de Diego. <b>6 min by car</b> (27 on foot, no). Open 24 h, huge liquor aisle, The House wine shop upstairs (from 10 AM).",
         "links": [{"url": GM + "SuperMax+De+Diego+114+Av+Jose+de+Diego+San+Juan", "label": "Map", "icon": "📍"}]},
        {"icon": "🚗", "name": "Saturday's big stock-up: one Uber XL run",
         "text": ("After check-in, 2–3 people take an Uber XL to SuperMax De Diego and an XL back (~$12–20 each way, estimate; ~1 hr all in). "
                  "That run carries the cases of beer, the handles and breakfast for 12. Everyone else walks to Plaza Loíza for ice and snacks.")},
        {"icon": "🚶", "name": "Walking it back",
         "text": ("Plaza Loíza is the walkable one. Send 4 people: a case of beer is one person's whole job, everyone else takes two bags, "
                  "ice goes last. Over that, call one XL for the 400 m home.")},
        {"icon": "📦", "name": "Delivery",
         "text": ("<b>SuperMax Online</b> delivers to Ocean Park (it's on their delivery-area list): order by 3 PM for same day if slots are "
                  "open, ~$50 minimum, and someone 21+ has to be home with ID for alcohol. <b>Uber Eats</b> covers top-ups from Walgreens and "
                  "convenience stores, not supermarkets. <b>Instacart</b>: no sign it serves Puerto Rico."),
         "links": [{"url": "https://www.supermaxonline.com/", "label": "SuperMax Online", "icon": "🛒"},
                   {"url": "https://www.ubereats.com/city/san-juan-san-juan", "label": "Uber Eats", "icon": "🛵"}]},
    ],
    "foot": "Hours and walk times from Google Maps (checked Nov 30). Delivery details from SuperMax's FAQ; the Uber Eats store list is unverified."
}

# ---------------- rain plan ----------------
trip["rain"] = {
    "title": "If it rains",
    "lead": ("Showers in March are usually short; wait 30 minutes before cancelling anything. If the boat gets cancelled, Thursday "
             "morning is its rain date. Hours below are from each place's own site, so check the day of."),
    "items": [
        {"icon": "🎨", "name": "Museo de Arte de Puerto Rico (Santurce)",
         "text": "The big one: Puerto Rican art in an old hospital, plus a sculpture garden. ~10 min by Uber. Check the day's hours first.",
         "links": [{"url": "https://mapr.org/", "label": "MAPR", "icon": "🎨"}]},
        {"icon": "🥃", "name": "Casa Bacardí (Cataño)",
         "text": "Distillery tours with tastings, across the bay. ~25 min by Uber. Book a tour slot ahead; groups of 12 need it.",
         "links": [{"url": "https://www.bacardi.com/casa-bacardi/", "label": "Casa Bacardí", "icon": "🥃"}]},
        {"icon": "🛍️", "name": "Distrito T-Mobile / The Mall of San Juan",
         "text": "Indoors, food halls and bars at Distrito T-Mobile; the mall is next to the airport.",
         "links": [{"url": "https://www.distritot-mobile.com/", "label": "Distrito T-Mobile", "icon": "🏟️"},
                   {"url": "https://www.simon.com/mall/the-mall-of-san-juan", "label": "Mall of San Juan", "icon": "🛍️"}]},
        {"icon": "🍸", "name": "A Condado hotel bar",
         "text": "La Concha's lobby bar or another Ashford Ave hotel. Dry, air-conditioned, drinks. No beachwear.",
         "links": [{"url": GM + "La+Concha+Resort+San+Juan", "label": "La Concha", "icon": "📍"}]},
        {"icon": "🍿", "name": "House movie night",
         "text": "Cards, a movie, Uber Eats. The forts are mostly covered galleries, so drizzle doesn't kill Sunday."},
    ],
}

# ---------------- compare.json ----------------
J = cmp_["activities"]["jetski"]
for pk in J["picks"]:
    if pk["name"].startswith("Ocean Pro freestyle"):
        pk.update(pp=77, cmp=77, pp_note="~$71 ride + ~$6 Ubers there and back", transport="Same spot in Piñones, ~$3 each way by Uber")
    if pk["name"].startswith("Ocean Pro guided"):
        pk.update(pp=138, cmp=138, pp_note="$132 ride + ~$6 Ubers there and back",
                  transport="Leaves from Piñones (Boca de Cangrejos), ~10 min by Uber (~$3 each way)")
O = cmp_["activities"]["oldsj"]
for pk in O["picks"]:
    if pk.get("time", "").startswith("~10:30 AM"):
        pk["time"] = "9 AM (El Morro opens; 4 cruise ships in port), 2–3 hrs: El Morro, then the walk down to lunch"

# ---------------- restaurant_details.json ----------------
det["Vianda (Santurce)"]["price"] = "$$$ · ~$145–160 pp all-in for the private room (tax + 20% service on the bill; don't tip again)"
mp = det["Mario Pagán (Condado)"]
mp["price"] = "$$$ · ~$140–170 pp all-in (estimate; service charge not published)"
mp["book"] = {"method": "Phone or contact form (private room)", "url": "https://mariopaganrest.com/contacto/"}
det["JungleBird"]["hours"] = det["JungleBird"]["hours"] + " Check their Instagram the day of."

json.dump(trip, open(P("data", "trip.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(cmp_, open(P("data", "compare.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
json.dump(det, open(P("data", "restaurant_details.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok")
