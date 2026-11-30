import json
p='/Users/griffinwright/code/sanjuan-larptinerary/data/trip.json'
d=json.load(open(p,encoding='utf-8'))

d['maybe_note']="Emma and Xander are maybes. Not counted in rooms or the split until they say so."
d['plans_lead']="Tap In, Maybe or Pass on each one. Votes are live for everyone, no login, just pick your name. El Yunque and Old San Juan happen regardless. This is a democracy, unlike the house vote."

P={x['slug']:x for x in d['people']}
P['griffin']['note']="Built the house ranking. Wanted a pool. Got a pool."
P['maddie']['note']="Organizer. Asked for beach, pool, everyone in one house, bars in walking distance."
P['noah']['note']="Booked the house and fronted the money. Pay him back."
P['andrew']['note']="Beach over pool. First to call out the ~$500 flights."
P['reyna']['note']="Named the chat. Asking Frontier about a group rate."
P['anna-b']['note']="Floated the two-Airbnbs plan."
P['anna-n']['note']="Made the Splitwise."
P['patty']['note']="Here for the nightlife. Saturday is La Placita."
P['marco']['note']="Confirmed."
P['tony']['note']="Confirmed."
P['pablo']['note']="Newest in the chat."
P['ben']['note']="Added Nov 29."

D=d['days']
def S(i):
    return {s['id']:s for s in D[i]['stops']}

# Day 0
D[0].update(title="Arrive", glance="Land 4:13 PM. Two Ubers. Pool. Walk to dinner. La Placita if you're alive.",
  intro="Land 4:13 PM local. Two Uber XLs to the house, ~10 min. Check-in is after 4. Dinner is a 12-minute walk. Saturday is La Placita's big night, optional.")
s=S(0)
s['s0-fly']['text']="Lands 4:13 PM. Puerto Rico is an hour ahead of Boston this week. <b>Not booked yet</b>: everyone buys their own seat. Checked bags are ~$100, which is highway robbery."
s['s0-uber']['text']="Request both XLs at once from the rideshare pickup. 6 per car. ~10 min to the house."
s['s0-house']['text']="Check-in after 4:00 PM. Noah has the address and door code in the Airbnb app. Pick beds, then pool. Sunset ~6:35 PM."
s['s0-house']['title']="Check in, pool"
s['s0-dinner']['text']="Criollo seafood on Calle Loíza, ~12 min walk. Shrimp mofongo, or pick a whole fried snapper from the case. Call ahead for 12."
s['s0-tap']['text']="46 taps, 18 Puerto Rican beers, around the corner from dinner. Open till 2 AM Saturday."
s['s0-placita']['text']="Market square that turns into a street party Thu–Sat. Saturday is the busiest, peaks ~midnight–2 AM. No cover. Uber there (6 min), don't walk it at night."
s['s0-placita']['photo_caption']="La Placita, Saturday night"

# Day 1
D[1].update(title="Old San Juan", glance="Forts in the morning, lunch, pool, Raíces, salsa at La Factoría.",
  intro="15 min away. Forts before it gets hot, walk downhill through town, pool break, back for dinner and Sunday salsa. <b>Definite.</b>")
s=S(1)
s['s1-kasalta']['text']="Ocean Park bakery. Mallorca with ham and cheese, café con leche. Counter service, handles 12 fine."
s['s1-morro']['text']="Two Uber XLs (~$20–32 per car). $10 covers <b>both</b> forts for 24 hours. <b>Card or contactless only, no cash.</b> 1.5–2 hrs."
s['s1-morro']['photo_caption']="Old San Juan"
s['s1-walk']['text']="Downhill from El Morro: Capilla del Cristo, Calle Fortaleza (umbrellas if they're up), the La Perla overlook, Paseo de la Princesa. Free."
s['s1-lunch']['text']="Cheap homestyle Puerto Rican food. Small room, so split into two tables."
s['s1-sancris']['text']="The bigger fort. Same $10 ticket from the morning. Tunnels and sentry boxes."
s['s1-pool']['text']="Uber home, nap, pool. Sunset ~6:35 PM."
s['s1-dinner']['text']="Big themed room, Puerto Rican classics (churrasco mofongo, pernil). Handles groups but call ahead or wait ~30 min."
s['s1-factoria']['text']="Six connected bars, live salsa in the back room Sundays and Mondays. Free entry. El Batey (dive bar) is a few blocks over if it's open; hours unverified."

# Day 2
D[2].update(title="El Yunque + Luquillo", glance="Rental cars. Rainforest by 9 AM. Beach kiosks. ATV or horses.",
  intro="Rainforest in the morning, beach kiosks for lunch, ATV or horses after. <b>Uber can't pick up inside El Yunque</b>, so we drive rental cars. No reservation, free, first-come: be at the gate before 9. La Mina Falls is closed. El Yunque is <b>definite</b>; the afternoon is a vote. New moon tonight.")
s=S(2)
s['s2-leave']['text']="2 minivans or 3 cars. ~50 min via PR-3 and PR-66. Grab Kasalta to go."
s['s2-yunque']['text']="In order: La Coca Falls (roadside), Yokahú Tower, lower Juan Diego Falls, Mt. Britton lower trail. <b>Closed:</b> La Mina Falls, the Mt. Britton Spur and the Upper El Yunque trail (till ~April 2027). If the gate's full: Angelito Trail swimming hole on PR-988. Gates close 5 PM."
s['s2-yunque']['photo_caption']="El Yunque"
s['s2-kiosks']['text']="~60 food stalls on the beach, 15 min from the forest. Alcapurrias, bacalaítos, mofongo, piña coladas. Swim at Balneario La Monserrate after."
s['s2-atv']['text']="Guided 1–2 hr ride in the foothills with a river swim stop. You will get muddy. Drivers need a <b>physical license</b>. Whoever paid brings the <b>physical card + ID</b>. Check in 45 min early."
s['s2-horses']['text']="Same park. 2.5 hr Paso Fino ride on the beach. People can split between ATV and horses. Closed-toe shoes required."
s['s2-home']['text']="~50 min back. Fill the tanks."
s['s2-dinner']['text']="Puerto Rican home cooking, done properly. Whole chillo frito, cabrito stew, buñuelos. Open Mondays, good with big groups. Resy or call."

# Day 3
D[3].update(title="Fajardo: boat + bio bay", glance="Catamaran to Icacos, early dinner, glowing water at 8:30 PM.",
  intro="One long day on the east end. The marina and the bio bay are 15 min apart, so it's one drive. Day after the new moon, so it's as dark as it gets. <b>Both are a vote.</b> Boats cancel about one winter day in several; Thursday is the rain date.")
s=S(3)
s['s3-leave']['text']="~60–70 min in the rental cars. Pick a driver per car who stays sober tonight."
s['s3-boat']['text']="Snorkel and beach at the uninhabited cays. Lunch and piña coladas on board. Shared boat ~$80–140 pp, private boat for 12 ~$75–190 pp. <b>Reef-safe sunscreen only.</b>"
s['s3-beach']['text']="Calm public beach in Las Croabas, near the lagoon. Rinse off, kill time."
s['s3-dinner']['text']="A seafood place in Las Croabas, or back to the Luquillo kiosks (15 min) and try different stalls than yesterday."
s['s3-biobay']['text']="Mangrove channel, water sparkles blue-green when you move it. Book the <b>8:30 PM</b> slot, arrive 20 min early. It's sparkles, not a glowing lake. No swimming, no valuables, bring dry clothes. Home ~11:30 PM."
s['s3-biobay']['photo_caption']="Laguna Grande, no moon"

# Day 4
D[4].update(title="Beach day + Santaella", glance="Sleep in. Beach, pool, maybe jet skis. Santaella, then La Placita.",
  intro="The easy day. Return the cars, sleep in, beach and pool. Dinner is the one nice group meal: Santaella, then the bars outside its door.")
s=S(4)
s['s4-cars']['text']="Pinky's on Calle Loíza for wraps and batidos, or Café con Cé for coffee (hours unverified)."
s['s4-jetski']['text']="10 min away. Guided ride to Piñones or a freestyle rental. Two per ski. Drivers 18+ (some places 21+) with a license. Mornings are calmer."
s['s4-beach']['text']="Parque Barbosa beach is a short walk. Ocean Park has almost no beach bars, so bring food and drinks from Kasalta or Pinky's. Then pool."
s['s4-dinner']['text']="Modern Puerto Rican at La Placita. For 11+ they <b>require</b> the group prix fixe: ~$125 pp, prepaid, non-refundable. ~$160–190 all-in. Wear real shoes."
s['s4-dinner']['photo_caption']="Santaella"
s['s4-bars']['text']="Tiki bar across the street, then the plaza. Wednesday is quieter than the weekend."

# Day 5
D[5].update(title="Condado + early night", glance="Beach. Pack. Drinks in Condado. Dinner at 5:30. Bed.",
  intro="Last full day. The cars come at 4:30 AM, so dinner is early and so is bed. If Tuesday's boat got cancelled, this morning is the backup.")
s=S(5)
s['s5-beach']['text']="Ocean Park or Condado beach. Or the boat, if Tuesday got rained out."
s['s5-pack']['text']="Bags by the door tonight. Do the host's checkout list now, not at 4 AM."
s['s5-sunset']['text']="La Concha's lobby bar or a rooftop. No beachwear."
s['s5-sunset']['photo_caption']="Condado, last evening"
s['s5-dinner']['text']="James Beard-winning Puerto Rican cooking. Corn arepas, eggplant with lamb and dates. Dinner Thu–Sat only. Book an early table, call about 12. Backup: El Jibarito."
s['s5-bed']['text']="Confirm the two scheduled Uber XLs for 4:30 AM. Set two alarms."

# Day 6
D[6].update(title="Fly home", glance="4:30 AM cars. 6:54 AM flight. Boston 10:13 AM.",
  intro="Out the door at 4:30 AM for the 6:54 flight. Nobody will be pleasant and that's fine.")
s=S(6)
s['s6-alarm']['text']="Follow the host's checkout notes for keys and the door. Last sweep for chargers and IDs."
s['s6-cars']['text']="Scheduled the night before. ~10 min to SJU. At the airport by ~5:00."
s['s6-fly']['text']="Nonstop, 4h 19m. Lands Boston 10:13 AM. <b>Not booked yet.</b>"

A={a['id']:a for a in d['activities']}
A['yunque']['summary']="Rainforest, ~50 min east. Free, no reservation, first-come. We drive because Uber can't pick up inside. Pairs with the Luquillo kiosks."
A['oldsj']['summary']="Two Spanish forts on one $10 ticket, the old city, and the best bar street on the island. 15 min from the house."
A['biobay']['summary']="Night kayak through mangroves; the water lights up when you paddle. We're there on the new moon, which is the best timing you can get."
A['boat']['summary']="Catamaran from Fajardo to the Icacos cays. Snorkel, lunch, piña coladas. Same town as the bio bay, so same day."
A['horses']['summary']="Paso Fino horses on Luquillo Beach at Carabalí, 15 min from El Yunque. Campo Rico is the cheaper ride 20 min from the house."
A['jetski']['summary']="Isla Verde beach, 10 min away. Guided ride to Piñones or a freestyle rental. Two per ski."
A['atv']['summary']="Guided ATV ride at Carabalí with a river swim, right after El Yunque. Campo Rico (20 min) and Toro Verde (mountains, giant zipline) are the alternatives."
A['boat']['caveat']="Shared boats are 40–70 strangers. A private boat for 12 is ~$875–2,250 total. Winter swell cancels some days; Thursday is the backup."

h=d['house']
h['blurb']="7 bedrooms, 2 baths, private pool with a peacock mural, Ocean Park. Short walk to the beach at Parque Barbosa and to Calle Loíza. Booked and paid by Noah, who is keeping track of whose kneecaps he has to break."
h['money'][4]=["Rough total per person","~$1,600–2,100 (house, flight, food, activities, rides)"]

f=d['flights']
f['lead']="Same Frontier nonstops for everyone. Found, not booked. Buy your own seat this week unless the group rate comes through."
f['tips'][1]="Frontier's <b>Economy Bundle</b> includes a carry-on. Base fare gets you a small personal item. A checked bag is ~$100. Yes, really."
f['tips'][4]="Post your confirmation in the group chat, not on this page."

for b in d['booking']:
    if b['id']=='payback': b['text']="~$399.50 each (÷ 12). Use the Splitwise from the chat, however traumatizing."
    if b['id']=='vote': b['text']="In / Maybe / Pass on the bio bay, boat, horses, jet skis and ATV, so we know what to book."

pk=d['packing']
pk['lead']="Low 80s, sunny, short showers. Pack light, Frontier charges for bags. Tap items to tick them off (saved on this phone)."
pk['weather'][1]=["Sea","~79°F","warm enough"]
pk['alert']=pk['alert'].replace("<b>Heads up:</b> bring","Bring")

d['food']['lead']="One sit-down dinner a night, picked to fit the day. For 12, call even if they're on OpenTable or Resy. Big-group bills often include a service charge, so check before you tip. Nothing booked yet."

json.dump(d,open(p,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
# lint: no ! or vibe words in prose
blob=json.dumps(d,ensure_ascii=False)
import re
for w in ['!','vibe','epic','unforgettable','paradise','gooner']:
    if w in blob.lower(): print('check:',w, [m.start() for m in re.finditer(re.escape(w),blob.lower())][:5])
print('ok')
