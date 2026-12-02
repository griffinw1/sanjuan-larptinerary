# CLAUDE.md — The Larptinerary · San Juan (Spring Break '27)

Auto-loaded by Claude Code. Read it fully before editing.

## What this is

A screen-first, **mobile-first** itinerary site for the "Senior Spreak" group trip to **San Juan, Puerto Rico,
Sat Mar 6 – Fri Mar 12, 2027**. It follows the Aspen trip site's approach (`~/code/Aspen Trip 2/itinerary.html`):
an opening gate, "who are you", tabbed panels, day timelines, a map, eggs. It has its own **Old San Juan pastel** theme,
and dark mode is "bio bay night".

- **Live:** https://griffinw1.github.io/sanjuan-larptinerary/ (GitHub Pages, public repo `griffinw1/sanjuan-larptinerary`).
- **Sister site:** https://griffinw1.github.io/sanjuan-spring-break/ (house ranking + house voting, repo `~/code/sanjuan-spring-break`).
- `~/code/spring-trip-2027` is an older, unrelated 4-person luxury plan. It is NOT this trip.

## How it's built

```
src/template.html   the app: all CSS + JS, renders from window.TRIP / window.MEDIA
data/trip.json      ALL trip content (days, stops, activities, house, flights, food, booking, packing, places)
media/*.webp        photos (CC / PD; credits in media/manifest.json)
research/*.json     raw research from agents (activities.json, food_nightlife.json); source material only
_dev/build.py       template + trip.json + manifest.json → index.html
index.html          the BUILT page (what Pages serves). Never hand-edit; rebuild.
```

**To change content:** edit `data/trip.json`, then run `python3 _dev/build.py`.
**To change look or behaviour:** edit `src/template.html`, then rebuild.
**Preview:** `python3 -I -m http.server 8793` in the repo, then open http://127.0.0.1:8793/. Opening the file directly works
too (no fetches), but the map and fonts need internet.
**Deploy:** commit and push to `main`; Pages serves the repo root. Ask Griffin before pushing anything new that's public.

**Never build HTML through a Python f-string or a shell heredoc containing `$`**: prices get corrupted. Use
`str.replace` on tokens (that's what build.py does).

## Design system: "Old San Juan pastel"

- Tokens live in `:root` at the top of the template. Light: cream `#FFF4E6` background, white cards; accents are coral
  `#E8705A`, mango `#F2B544`, turquoise `#1B9AA0`, sea `#0F6F8A`, pink `#E3638C`, lilac `#8E7CCB`, and adoquín blue `#3F6E8F`.
- Dark (`[data-theme="dark"]`): "bio bay night", navy `#06161F` with glowing teal `#3EE6CF`. Tapping empty page space in
  dark mode spawns bioluminescent glow (sprites on the `#fx` canvas).
- Fonts: **Fraunces** (display serif) + **Outfit** (sans).
- The gate's row of colonial houses is procedural SVG (`drawFacades()`), so there's no image to load.
- **Tactile rules:** tap targets ≥44px (most are 48–56). `.tap` elements get a press state (scale + shadow "push"),
  plus `navigator.vibrate` on Android through `buzz()`. Phones (<1000px) get a bottom tab bar (Home · Days · Vote · Map ·
  More sheet); desktop gets top tabs. You can swipe between days (touch handlers on `#daysTrack`) or use the arrow keys.
- **Performance:** no per-frame `shadowBlur` or `fillText`. All canvas effects draw pre-rendered sprites, and the loop
  stops when there are no particles. Everything respects `prefers-reduced-motion`.
- Photo plates: `.plate` (a dashed mango inner frame) and `.plate.tile` (an azulejo-striped frame). Captions + credits
  are inside them, and tapping opens the lightbox.

## Features / state

- **Who are you:** chosen on the gate or from the pill in the top bar. Stored in `localStorage.sjWho`. It drives the
  "Your trip" card, vote identity and "You" tags on booking items.
- **Voting (Plans tab):** In / Maybe / Pass per activity, shared live with no login, using the free KV store the house-voting
  site uses (`keyvalue.immanuel.co`, app `va3p6x28`, keys `lpv_<slug>`; the value looks like `biobay2~atv1`). **The store rejects values containing a dot (404) and anything over ~214 chars (400)**, so keep values dot-free and chunk long records (lpi_/lpm_ already do). Writes are
  blind (`no-cors`), then read back to confirm. Leaderboard score = 2×in + 1×maybe.
- **Booking ticks / packing ticks:** per device (`sjTicks`, `sjPacked`). Items with `done:true` in trip.json show as done for
  everyone. (Shared ticks would need Firebase like Aspen. Not done yet.)
- **Countdown:** to takeoff, 2027-03-06 11:08 EST. Then "In San Juan · Day N", then "Until next time".
- **Eggs:** 5 hidden coquí frogs (`.coqui[data-egg=c1..c5]` plus the SVG one on the gate, `c2`); finding all five unlocks the
  Golden Coquí plus confetti, with a real coquí chirp from WebAudio. Extras: tap the countdown 5× and an iguana walks across;
  long-press the brand for a "salsa break"; dark-mode bio-bay glow taps. Progress is in `sjEggs`.

## Rules (Griffin's)

- Every external link opens in a **new tab** (a capture handler enforces it).
- The page is **public**: no confirmation codes, Airbnb manage links, door codes, Wi-Fi, exact address, or the Splitwise
  invite link.
- Never send messages, book, sign in or enter payment details without Griffin's explicit OK.
- Reading the group chat: **only scroll, click and zoom in Messages, never type or press keys there.** (On Nov 30, a search
  keystroke landed in the compose box and sent "frontier" to the group.) macOS blocks `chat.db` without Full Disk Access.

## The trip (facts as of Nov 30, 2026)

- **Group (12):** Griffin, Maddie, Noah, Andrew, Reyna, Anna B., Anna N., Patty, Marco, Tony, Pablo, Ben.
  Emma and Xander are maybes, shown only as a side note (not in rooms or the split).
- **House: BOOKED by Noah.** Airbnb "Ocean Pacific beach Residence" (host Francheska), https://www.airbnb.com/rooms/802338516522279234.
  - Ocean Park, by Parque Barbosa, a short walk to Calle Loíza.
  - Check-in Sat Mar 6 after 4 PM; checkout Fri Mar 12 by 11 AM. 12 adults.
  - **$4,794 for 6 nights (~$399.50/pp)**. Free cancellation before **Feb 20, 2027**.
  - 7 BR / 11 beds / 2 baths, private pool with a peacock mural, 4.77★ (86).
  - Beds: BR1 queen, BR2 queen, BR3 2 bunks, BR4 queen, BR5 queen, BR6 king, BR7 king + sofa bed. Rooms are unassigned.
- **Flights: FOUND, NOT BOOKED.** Frontier nonstop:
  - Out: BOS 11:08 AM → SJU 4:13 PM, Sat Mar 6.
  - Back: SJU 6:54 AM → BOS 10:13 AM, Fri Mar 12.
  - ~$518 on Expedia with the Economy Bundle (carry-on included); ~$550 realistic.
  - Maddie + Reyna asked about a group deal; otherwise everyone buys their own seat. No flight numbers yet.
- **Money:** Noah is tracking the house cost himself. Anna N. made a Splitwise group "Spring Break 2027" for everything else.
- **Activities:** the Old San Juan forts are definite. The private Old SJ guide, ATV (PR As A Local, Mon), the catamaran (Tue) and
  jet skis (Wed) are votes; the hike, bio bay and horses were cut. Booking items for those four have owner Griffin and hard dates.

## Media

- `media/*.webp`: scene photos (Wikimedia Commons / Flickr CC via Openverse), credited in `media/manifest.json`. MEDIA keys are
  `subject` or `subject_N`. Hand-checked Nov 30: the cruise-ship horse photo was cut; the bio bay, ATV and jet ski photos were
  swapped for the `_2` versions.
- `media/opt/*.webp`: per-option photos scraped from each operator's official site (Griffin OK'd this, as with Element 47
  on Aspen), credited "<Operator> (official site)" with a source link. They live in `activities[].options[].photos`.

## Ambient + tactile layer

- `#amb` canvas: bougainvillea petals tumble down behind the cards in light mode; teal sparkles rise in dark mode. Sprites
  only, ~30fps cap, paused when hidden, off with reduced motion.
- `.palm` swaying frond shadows (procedural SVG, CSS animation).
- `.tilt` cards follow the cursor on desktop and lean toward your thumb on press, with a sheen. `.wave` edges sit on the hero
  and day banners and surge on tab/day change (`sj:tab` event).
- Cursor follower (fine pointer only): small petals, or glow specks in dark mode, on the `#fx` canvas.
- Map: see "The Map tab (3D)" below.
- Ideas not built yet: passport stamps on visited days, gate sky that matches real San Juan time, a night coquí chirp
  (with a sound toggle).

## Restaurant rule (Griffin)

Every restaurant pick is either something most people would like, or Puerto Rican, ideally both. It must work for **12**:
takes a big-group booking, isn't a tiny tasting-menu room, and the price is OK for everyone. The Beli shortlist + the plan
for pulling exact scores is in `research/beli_shortlist.md`.

## Copy tone

Griffin's rule: nothing corny or earnest. Blunt, deadpan, group-chat funny ("12 gooners on an island", "Please find them or
I'll touch you"). Facts first (time, place, cost), at most one joke per spot, nothing mean about one person, nothing a
parent would flinch at about drinking. No "vibes / epic / paradise".

## Integrating the inbox ("Tell Griffin")

People send requests from the site's **Tell Griffin** panel (room + roommates, flight, own plan, food, other). They live
in the KV store as `lpm_<slug>` (chunked; see FEATURES.md) and show on the site as **pending** until they're applied.
When Griffin says "integrate the inbox":

1. **Run the report:** `python3 -I _dev/inbox.py`. It pulls all 12 people (retries, 503s are normal), prints messages
   grouped by type with ids (`slug:id`), flags conflicts, and writes `research/inbox_latest.json`. If someone shows as
   unreachable, run it again.
2. **Resolve conflicts.** The report flags two people asking for the same room, more people than beds, someone asking for
   two rooms, and someone placed in two rooms (as a requester or a named roommate). The newest request from a person
   wins unless their note says otherwise. **Ask Griffin when it's ambiguous** (who gets the room, who goes in the bunks).
   Don't guess.
3. **Apply to the data:**
   - Rooms: set `who` on the room in `data/house.json` (`floors[].rooms[]`, by room id, e.g. `"who": "Maddie + Reyna"`).
   - Flights: add the flight number and times to `trip.json` → `flights` (per person, e.g. a `flights.people` list of
     `{slug, in, out}`, or a chip on the leg if it's the group flight). **Flight numbers only. Never confirmation codes.**
   - Own plans: put them in that person's itinerary if it's just them (they can also add it on the Days tab), or into
     `trip.json` `days[].stops` if it involves the group.
   - Food: record allergies / won't-eat in `trip.json` (e.g. `food.restrictions`: `[{slug, allergies, avoid}]`) so dinner
     bookings for 12 can mention them.
   - Other: do what it says if it's a data change, otherwise tell Griffin.
4. **Rebuild:** `python3 _dev/build.py` (and check it in the browser).
5. **Mark each handled message done** with a short reply in Griffin's tone (blunt, no exclamation marks):
   `python3 -I _dev/inbox.py --mark-done maddie:mx3abc12 "You're in Room 2 with Reyna." --write`
   Use `--note slug:id "reply"` for "seen, not doing it". Without `--write` it's a dry run. It re-reads right before
   writing, so messages sent in the meantime are kept, then verifies the read-back twice.
6. **Ask Griffin before publishing** (commit + push). The page is public: no confirmation codes, door codes or anything
   private in the data or the replies.

Testing: only ever write to `griffin`'s key (`--reset griffin --write` clears it; resetting anyone else needs `--force`
and Griffin's OK). The store is live and shared with the whole group.

## Spanish lock (`src/features/05-lang.*`, OFF by default)

The joke: the site is in Spanish until Noah or Pablo solves a Spanish scavenger hunt that unlocks English for everyone.
It ships **off**. While off, the site is plain English with zero visible change. It makes one cheap read of `lpl_on`
on load and nothing else.

- **Turn it on for everyone:** set the KV key `lpl_on` to `1`. That's a POST to
  `https://keyvalue.immanuel.co/api/KeyVal/UpdateValue/va3p6x28/lpl_on/1`; send `Content-Length: 0` with curl or IIS returns 411.
  Read it back to confirm. Or set `var LANG_LOCK_ON = true;` at the top of `05-lang.js` and rebuild.
  Any other `lpl_on` value (`-`) means off.
- **Reset the hunt / re-lock English:** set `lpl_unlock` to `-` (same URL pattern) and read it back. When unlocked, it holds
  `<slug>~<unixSeconds>` of whoever pressed the button. Keys found are per device (`sjLangKeys`); `SJLang.resetKeys()` clears them.
- **Owner bypass (this device only, never unlocks anyone):** add `?lang=en` to the URL, or set `localStorage.sjLangDev = 'en'`.
  `es` works too.
- **Preview the lock locally without touching the store:** add `?langlock=1`, or set `localStorage.sjLangLockDev = '1'`.
- **Translations** live in `data/es.json`: `exact` (English → Spanish) plus `patterns` (regex, `$1` groups) for names and
  numbers. `build.py` inlines it as `window.ES` through the `/*__ES__*/` token. New copy shows in English until it's added
  there. Mark anything that must stay English with `data-no-translate`.
- Translation happens in the DOM after render. Code that reads text back (85-food / 88-distances match restaurant names
  in `h4`) still works because the names survive translation. Re-check if you add matching on translated words.

## Texting the group (separate, private)

`~/code/sanjuan-texts/` (NOT a repo; never commit or deploy). `send.py` texts the 11 trip-mates through Griffin's existing
Twilio account and A2P campaign (the same one as Phi Delt dues, creds copied from that repo's `.env`). It's a dry run by
default; `--send` asks you to type SEND. Risk: the campaign is registered for dues reminders, so heavy trip use could get it
filtered.

## Open questions / decisions (Nov 30, 2026)

1. **Flights:** everyone needs to buy the Frontier seats this week unless Maddie + Reyna's group-deal ask comes back. Add
   flight numbers once someone books.
2. **Rooms:** 7 rooms, 11 beds, unassigned. Who goes where (the bunk room is the hard sell)?
3. **Activity vote:** guide / boat / jet ski / ATV. Book-by dates are on the Booking tab (ATV + boat by Dec 18, guide by Jan 15,
   jet skis: call now, online ~Feb 8; boat full refund until Feb 23).
4. **Cars:** resolved. No rentals: the ATV tour and East Island both pick up at the house.
5. **Dinners for 12:** Vianda (Sun, private room, ~$145–160 pp all-in incl. 20% service) and Mario Pagán (Thu, private room,
   ~$140–170 pp all-in, estimate). Santaella is only a backup.
6. **Vote store reliability:** keyvalue.immanuel.co throws 503s/CORS errors at times (retries are in). Move to Firebase like
   Aspen if it keeps flaking.
7. **Shared booking ticks:** they're per-device right now. Make them shared (Firebase)?
8. **Emma / Xander:** if either confirms, add them to `people`, the split and the rooms.
9. **Unverified:** some dinner phone numbers and catamaran/jet-ski prices (marked in the research JSON). Beli scores for the
   dinner picks aren't pulled yet (beli-lookup skill).

## Secrets sync (Nov 30)
- `src/features/66-secretsync.*`: each person's coquí + secret finds are saved to the shared KV store as `lps_<slug>` = base36 bitmask of 14 bits (c1..c5, then the 9 secrets in `SJEggs2.meta()` order). Full set = `cn3`.
- Profile → device: on load, bits saved under your name are written into localStorage, then the page reloads once. Device → profile: OR-merged, never wiped.
- One-time reset `EPOCH = 'r1-2026-11-30'`: everyone except `KEEP` (griffin, anna-b, patty) is wiped to 0 on each device, once per person.
- Leaderboard sits inside the secrets dropdown (`.ss-board`). KV writes from curl need `-H "Content-Length: 0"` (else 411).

## The Map tab (3D, Dec 1 2026)
- `src/features/86m-map3d.{js,css}`. MapLibre GL **4.7.1** (unpkg, exact pin) + OpenFreeMap vector tiles: `liberty` in light, `dark`
  (repainted navy) in bio-bay mode. It loads lazily on the first Map tab open: core `initMap()` → `SJMap3D.open()`. Griffin picked
  "3D buildings + walks" first; Google photoreal was added Dec 1 as the "3D photo" mode (below).
- **3D buildings** are our own `sj-3d` fill-extrusion (the style's own extrusion layer is removed). Pitch is 50° when zoomed to ≥14, flat
  when zoomed out. The 2D button locks pitch to 0 (`sjMap3d`). Satellite = Esri raster under the labels; buildings are hidden on it (`sjMapSat`).
- **Pins** are DOM markers with the same `.pinx` / `.pinhome` look. A tap opens the bottom card `#mapCard`. 87-mappics and 88-distances are
  unchanged: `SJ.markers[id]` is a shim whose `getPopup().getContent/setContent` feeds the card.
- **Day chips** (`#mapDays`): Trip + one per day. **Trip** = the all-pins overview. A day chip draws that day's **route in order**
  (below). The place chips (`#mapRail [data-fly]`) still filter by `places[].day` and stay below the map; search clicks them.
- **Day routes (Dec 1):** house → each stop in time order → house (Sat starts at SJU, Fri ends there).
  - Data: `data/dayroutes.json`, PRECOMPUTED by `python3 -I _dev/dayroutes.py` (routing.openstreetmap.de routed-foot / routed-car,
    geometries=geojson, RDP-simplified, cached by endpoints inside the file's `_cache`; `--fresh` re-routes everything). build.py inlines
    it as `T.dayroutes` and drops `_cache`. **Itinerary edits don't flow in: re-run dayroutes.py after changing stops, then build.**
  - Stop → coords lives in `STOP_MAP` at the top of the script (place id from trip.json places, a distances.json name, or a `SPOTS`
    entry). Unmapped stops fall back to auto rules ("At the house" chip → house row; travel stop saying Uber/van → leg mode; title
    naming a known place → pin; else skipped and printed). Approximate spots: `atvranch` (PR As A Local doesn't publish its ranch; uses
    Carabalí's coords), `cangrejos` (Cangrejos Yacht Club, Boca de Cangrejos), `cristo` (Capilla del Cristo).
  - Leg mode: travel-stop text / STOP_MAP wins (🚐 tour van Mon, East Island van Tue; 🚗 Uber XL airport, as trip.json says), else walk
    under 1.2 km, otherwise 🚗 Uber.
  - Map: numbered DOM pins `.sjn` (time + name label), mode-colored lines (`sj-day-*` layers: walk teal dotted, Uber coral, van violet),
    leg chips `.sjleg` at each leg's midpoint. Pins on the route replace the place pins; the day's other places stay as `.dim` pins.
    `collide()` hides labels / chips that overlap (tries the label on the left first, `.lf`), re-run after every move.
  - Day card `#mapDayCard` (bottom sheet on phones, left panel ≥700px, collapsible, `sjMapDayMin`): stops + legs; tapping a row or a
    numbered pin flies there and opens the place card, or a small stop card if the stop isn't in `T.places`. The day card hides while
    any card is open. 3D photo mirrors it: clamped polylines + numbered DOM pins (`prDay()`), framed on open.
  - API: `SJMap3D.day('d3')`, `SJMap3D.stop(i)`, `SJMap3D.dayRoutes`.
- **Events for other modules** (dispatched on `document`, e.g. for 67-diamond):
  - `sj:map-heading` `{bearing}` on rotate, MapLibre or 3D photo, throttled ~150 ms.
  - `sj:map-route` `{mode, to, name, min, km, from}` when a card's Walk/Drive route is drawn (`to` = place id, `from` = house|me).
  - `sj:map-day` `{day}` when a day chip is chosen (`'all'` or `'d0'`…`'d6'`).
  - `sj:map-photo` `{on}` when 3D photo opens / closes.
- **Walks:** the card's Walk / Drive buttons fetch live routes from `routing.openstreetmap.de` (routed-foot / routed-car), cached in memory.
  The line is dotted for walks and solid for drives. If the server fails, the card shows the saved distances.json numbers (`SJ.distFor`,
  exposed by 88) with no line. "Route from where I am" reads geolocation only on that tap; more than 60 km from the house falls back to
  the house. The 🚶 control (or the house card) toggles 5/10/15-min rings at 80 m/min, which are straight-line.
- **Full screen** is CSS (`.mapstage.fs` + `html.sj-mapfs`, lifts `main` above the bars), so it works on iPhone. Esc or ✕ exits. The map uses
  cooperative gestures in the page (two fingers / ctrl+scroll) and normal gestures in full screen.
- Theme changes call `setStyle`; `decorate()` re-adds every sj-* layer on `style.load`. Reduced motion → `jumpTo` instead of `flyTo`.
- **Fallback:** if WebGL, the library or the style fails (15 s timeout), the module tears down and calls `SJ.mapFallback()`, the old
  Leaflet map (still in the template). Force-test: stub `getContext('webgl')` to null before opening the tab.
- **3D photo (Photoreal, Dec 1):** Google Photorealistic 3D Tiles through CesiumJS **1.121.0** (jsdelivr, SRI-pinned, loaded
  lazily on first use), same approach and same ion token as the Aspen site (token is restricted to griffinw1.github.io +
  127.0.0.1:8791, so it's public on purpose). Entry: the third layer button **3D photo** (added by JS, so the Leaflet fallback never
  shows it), or **3D while on Satellite**. It's a `#sjpr` layer over the live MapLibre map, which stays underneath: the card, day
  chips, place chips and Walk/Drive all keep working, and pins/routes are mirrored into Cesium (DOM pins projected per frame, the
  route as a clamped polyline). Opens at the MapLibre camera (`prCam`), tilted 55°, at least street zoom. **✕ Flat map** hands the
  camera back (`prBack`) to whatever layer was on. Phones (coarse pointer) go full screen automatically, since Cesium takes every touch.
- Heights: Google tiles are WGS84 ellipsoid heights. The geoid here is ~-42 m, so street level ≈ -38 (`PR_BASE`); pins then snap to
  `scene.sampleHeight` as tiles load (El Yunque needs it). Collision detection only turns on after the first full load (the coarse root
  tile otherwise shoves the camera km up), and there's deliberately no sampled-height camera clamp for the same reason.
- **Turn / tilt (Dec 2):** both modes orbit around the ground point at the CENTRE of the screen, no sideways drift.
  - 3D photo: Cesium's own tilt/look/right-drag-zoom/pinch are off (they orbited around a pick under the cursor, often a
    coarse tile or the ellipsoid ~40 m up, so turning slid the camera hundreds of metres). `prOrbit()` catches the events in
    the capture phase on `#sjpr`: Ctrl/⌘ + drag, right-drag or middle-drag; two fingers = pinch toward the midpoint, twist
    around the centre, both fingers up/down = tilt (thresholds in `ORB`). One finger still pans (Cesium). Pitch −89…−12°.
  - Flat map: MapLibre's touch rotation (around the fingers) is off; `twistCenter()` turns around the centre instead and
    writes the transform directly (jumpTo would cancel the running pinch). Pinch, two-finger move and tilt are MapLibre's.
  - Testing: synthetic touch pointer events can't drive Cesium's own handlers (its setPointerCapture throws), but they do
    drive `prOrbit`; desktop drags can be dispatched as PointerEvent+MouseEvent with ctrlKey.
- Fail-safe: no WebGL, Cesium/script failure, token rejected (any origin but the two above, e.g. `localhost`), 25 s timeout, or >25
  tile failures before the first load → toast "3D photo couldn't load here", the button is removed, and it stays on MapLibre. Leaving the
  Map tab destroys the viewer. API: `SJMap3D.photo()` / `photo(false)`, state `SJMap3D._pr`. Walking rings don't draw in 3D photo.

## Modo Diamante (Dec 1, 2026): the post-Golden-Ticket hunt
- Files: `src/features/67-diamond.{js,css}` (core: state, unlock, theme, Home card + clues, endgame, `lpd_` sync, boat bridge
  inbox, frog factory, sprite FX engine) and `src/features/99-diamond-hunt.{js,css}` (the 30 triggers + one payoff animation
  each; runs last so every host module's DOM exists). Small hooks: 65-secretchip (💎 chip + diamond dropdown), 66-secretsync
  (leaderboard 💎 column/badges, calls `SJDiamond.loadBoard`), boat.html (inline bridge script). 86m-map3d is NOT touched:
  map items use `window.SJMap3D.map` read-only + our own MapLibre DOM markers, and listen for `sj:map-heading` / `sj:map-route`.
- **Unlock:** only with the Golden Ticket (all 14). The ticket on Home gets a crack → tap → it shatters → "Modo Diamante"
  card with Turn it on / Not now. On = `html.sj-diamond` (ice-blue accent) + frogs appear. Gold mode and Diamond mode are
  exclusive (the gold button switches Diamond off; finds are kept).
- **Builder override:** `?diamond=1` unlocks on this device without the ticket; finds go to a separate `dev:<slug>` bucket and
  NEVER sync. "Reset dev finds" is on the card. `?diamond=0` leaves. `SJDiamond.force(id)` plays + records any item.
  `?skyt=HH:MM` fakes San Juan time (sunset items).
- **Storage:** `sjDiamond {bucket:{id:ts}}`, `sjDiamondOn`, `sjDiamondRev`, `sjDiamondOnAt`, `sjDiamondSeen`, `sjDiamondDone`,
  `sjDiamondProg`, `sjDiamondInbox` (boat.html finds, merged on load/focus), `sjDiamondAll` (board cache), `sjDiamondDev`.
- **KV:** `lpd_<slug>` = base36 of a 30-bit mask, bits 0–14 = d1..d15, 15–29 = s1..s15 (`ITEMS` order in 67 is PERMANENT,
  append-only; full = `hra0hr`). OR-merged, read-back verified, no epoch wipe. `lpd_` is only read for people whose `lps_` is
  the full ticket (`cn3`). `lpd_first` = `<slug>~<ts>`, written once by the first real (non-dev) finisher.
- **Clues:** tier 1 riddle always; tier 2 "where" after 5 more finds since first shown, or someone else found it, or 72 h on;
  tier 3 "exactly" when 6+ people have it or from Mar 6. The last 3 unfound are blind until someone else finds them.
- **Where everything is (spoilers):** see `research/diamond_mode.md` → "As built".

## Dec 2 2026: practical pass (`_dev/patches/dec2_practical.py`)
- **Alcohol cutoff** (San Juan Public Order Code): no sales after 1 AM Sun–Thu, 2 AM Fri–Sat; hotel/casino bars *may* be exempt for
  their own guests only. Going-out stops now end at the cutoff (Sat 2:00, Sun/Wed/Thu 1:00) and each has a "What's good tonight" line.
  There's an "Alcohol hours" card in Getting around.
- **Sunday:** 4 cruise ships in port (CruiseMapper, a tracker, unverified), so Kasalta 7:45 → Ubers 8:30 → El Morro at 9 (NPS: 9 AM–5 PM).
- **Monday ATV** follows the operator: 7:30 AM–2:30 PM door to door; the Luquillo stop is the tour's beach hour (lunch extra), not a second lunch.
- **Wednesday:** new stop `s4-pinones` after jet skis = **Mi Casita Seafood** (place `micasita`, open daily). Kiosko El Boricua and La Comay are
  closed Mon–Wed per Google Maps (El Boricua Thu–Sun 10–6), so they're only mentioned. The jet ski pin is now `jetskis` at Boca de Cangrejos.
- Verified in Chrome/Google Maps Dec 2: El Morro 9 AM–5 PM daily; Walgreens Calle Loíza pharmacy 9–1:30 + 2–8 daily (store 24 h).
- **House tab:** "Help + supplies" (`house.emergency`, `house.groceries`, rendered by `infoCard()`), and "What this costs you" (`house.costs.rows`,
  g = core / pick / alt; totals are computed in `costTotals()`, so edit the rows, not the totals). Home shows the same totals + the rain card (`T.rain`).
- **Booking:** the guide / ATV / boat / jet ski / house-cancellation items are owned by Griffin (`who: griffin`) with hard dates; `cars` was merged away.
- House coords (18.44955, -66.04692) match OSM's 2157 Calle Loíza; research/groceries.md used a different listing's pin.
- Spanish strings for the new copy are NOT in data/es.json (lang lock is off; it shows in English).

## Dec 2 2026: Phase 3 (feel + Home cleanup + map auto-route)
- **Home, no repeats:** the Now card (92n-now) owns your to-dos, the vote count and the flight. `#youCard` (renderYou) is now slim:
  your color, "Your version" of the week, Tell Griffin; hidden for guests. `#nextUp` (92-nextup) is only the **Scrub the week**
  slider (no flight header, no live now/next); it shows before AND during the trip (during, it starts at the current moment).
  `SJNextUp.at/timeline` stay for the Now card. Hunt hosts kept: d15/s3 still `#nextUp .nu-range input` (clue text now
  "Home → Scrub the week"), s10 `.hm-voters i`, kneecaps = any `[data-tick="payback"]` (the Booking tab tick), c1 in the coquí heading.
- **Motion tokens** in `:root`: `--d-1..4` (110/200/340/560 ms), `--e-out`, `--e-inout`, `--e-spring` (linear() spring, ζ 0.72),
  `--e-settle`, `--stagger`. `--ease`/`--spring` alias them. Reduced motion → d-3/d-4 = 1 ms. Durations in the template and feature
  CSS were bucketed onto the tokens (not 99d-outfits). Use the tokens for anything new.
- **Shared helpers on SJ:** `haptic(ms)` (vibrate, or the iOS 18 switch-checkbox tick), `popTap(btn, 'in'|'other')`,
  `savePill(afterEl)` + `saveState(pill, 'saving'|'saved'|'fail')`, `motionClose(el)` (plays `.sj-out` before dropping `.on`),
  `dragSheet(panel, close)` (follow-the-finger bottom sheet; used by #sheet and the inbox), `openDay(cardEl, i)` (View Transition
  from a card's photo into the day banner; plain go() elsewhere).
- **Votes:** core In/Maybe/Pass, 89-optvotes thumbs and 89c dinner vote show Saving… → Saved. Everyone sees it. / Didn't save.
  Kept on this phone, retrying (real retries: core uses the existing backoff; 89/89c retry at 5/10/20 s).
- **Days swipe:** momentum + axis lock + rubber band + spring settle (template `renderDays`). Lightbox grows from the thumb and drags
  down to close. `content-visibility:auto` on panel blocks / activity cards / stops (not the Map tab) for the first-open cost.
- **Map:** opening a place card auto-routes from the house (walk if distances.json says ≤ 20 min, else drive "(Uber)"); not for the
  house or SJU. Walk / Drive still switch.
- Testing without touching the live store: inject a fetch stub that swallows `UpdateValue` and serves written keys back (Phase 3
  used one in a throwaway `_p3test.html`, deleted after).

## Dec 2 2026: accuracy pass (`_dev/patches/dec2_accuracy.py`, from research/accuracy_sweep.md)
- **ATV times:** PR As A Local's FareHarbor calendar shows a **7:30 AM** slot for Mon Mar 8; the tour page text says "Departure 8:30am · 7 hours".
  The site says be ready 7:30, back ~2:30–3:30, confirm when booking. 2-hr rates on the booking page: $210 rider / $160 passenger (the
  $180/$130 in their blurb is stale). Deposit: Visa/Mastercard; 2 towels each; no hats under the helmet (on the stop, Booking, Packing).
- **The "how many nights" poll (86-nightspoll) is retired**: files moved to `_dev/retired/`, its Decided row removed, `lpq_` KV keys untouched.
- **Cost card:** rows with `dv: 's'|'t'` are the vote-open dinners. `prepCosts()` in the template sets their low/high from `T.dinnervote`
  (cheapest low → priciest high for that night) and rewrites the "All in" money line; 89c fills `[data-dvlead]` with the current leader.
- Food tab: night `text` renders as HTML; Sun/Thu cards say "Current plan · vote open" with a `data-dvjump` link (89c handles it anywhere).
- 87-mappics matches a place's NAME before its note, food places never borrow a scene photo, and the bio bay / horse rules are gone.

## Dec 2 2026: Phase 4 (the look), from research/proto/look/ (README "Review pass" ranking)
- **Sky clock + genie stops** (`src/features/96s-sky.{js,css}`): while the Days tab is open, a fixed `#dsky` layer (z -2, `html.dsky-on`)
  takes its two colours from the hour of the stop at ~45% of the screen, interpolated toward the next stop (trip.json `start`, else
  `time` with AM/PM picked to fall before `end`; own plans parse their `.tm`). Separate LIGHT / DARK keyframes; dark stays in the navy
  range so bio-bay glows and sparkles still read. Light mode after dark sets `html.dsky-night` (only the bare text on the sky flips light;
  cards keep their colours). The sticky `.daybar` gets a sun/moon arc + the stop's real time (`.dclock`, grid column 1) and its
  background follows the sky (`--skybar`, set on the bar, never on :root). Genie: `li.stop.gn` with `--e` 0→1 in the bottom ~16%
  (min 110 px) above the phone tab bar, measured from offsetTop (untransformed); not in Compact, not with reduced motion.
  Work happens in one rAF per scroll/resize while Days is open. API `SJSky.at(h)` (preview an hour), `SJSky.hourOf(stopId)`.
- **Split-flap board** (`src/features/41-board.{js,css}`): `#gateCount` (id kept for s13) is now a departure board: header
  "Departures · BOS → SJU" + live Boston clock (ET), rows `BOS → SJU` (hidden <420 px) / `FRONTIER 1108` / countdown, footer date +
  dep time ET + booked status from `flights.legs[0].booked`. 1108 is the departure time, not a flight number (none yet). Only changed
  cells flip; ticks stop when the gate is removed or the tab is hidden. Core `tickCount()` skips the gate once `data-board` is set.
  Nav pill keeps the core's text but reads as a flap tile and flips once when it changes. `SJBoard.wheelsUp()` rolls the board to
  `00D 00:00:00` (99-diamond-hunt's s13 effect calls it for the gate).
- **Flip-to-vote** (`src/features/96v-flipvote.{js,css}`): a real tap on In / Maybe / Pass on a Vote-tab activity card flips the card to a
  "You're in." / "Maybe." / "Pass." face (pivot at the buttons), holds ~1.25 s, flips back. Runs after castVote, reads the vote back from
  `SJ.votes()` (clearing a vote doesn't flip), ignores untrusted clicks (the swipe deck), mirrors the save pill (Saving… / Saved /
  Didn't save) on the face. Tap the face to flip back early. `SJFlipVote.flip(aid, v)` for testing.
- Hunt audit Dec 2 (dev mode, KV writes stubbed): d9, s13 (gate board + nav pill), s9, s8 (keys + swipe), d12, d5, s12, c4, `cannon`,
  iguana all fire. Not built: the days drum, letter dive, liquid reveal, crew swarm, coquí particles.
