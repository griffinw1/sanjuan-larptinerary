# FEATURES: the Larptinerary (San Juan)

Running list of what's built and what's next. Keep it current: move items to **Built** when they ship.

## How to add a feature (without touching the core template)

New features go in **`src/features/<name>.js`** (+ optional `<name>.css`). `python3 _dev/build.py` inlines them after the
main script, in filename order, each JS file wrapped in its own IIFE.

- Use the core through **`window.SJ`**: `T` (trip data), `PBY` (people by slug), `MEDIA`, `go(tabId)`, `showDay(i)`,
  `cur()`, `curDay()`, `who()`, `setWho(slug)`, `openPicker()`, `toast(msg)`, `buzz(ms)`, `confetti(n,x,y)`, `esc`, `avatar(p)`,
  `reduce`, `personalize()`, `isIn(slug, stop)`, `votes()`, `LS`.
- Events: `sj:ready` (SJ exists), `sj:who` (person changed), `sj:tab` (tab or day changed).
- The module script runs after the core, so `window.SJ` already exists when it does.
- Rules: tactile (≥44px targets, `.tap` press states, `SJ.buzz`), mobile-first, dark-mode aware, `prefers-reduced-motion`
  respected. No per-frame `shadowBlur`/`fillText` (pre-render sprites). External links open in a new tab. Nothing private
  on the page (door codes, Wi-Fi, confirmation codes, the Splitwise invite, phone numbers).
- Copy tone: blunt, deadpan, group-chat funny. Never corny (see CLAUDE.md → Copy tone).

## Built (Nov 30, 2026)

- **Gate** with a procedural pastel facade row, live countdown, "who are you" picker, an explanation of personal
  itineraries, and a "Best on a laptop in Chrome. Works fine on your phone." tip.
- **Tabs**: Overview · Days · Vote · The House · Flights · Map · Food · Booking · Packing. A bottom tab bar + "More" sheet on
  phones, top tabs on desktop.
- **Days**: 7 tabbed days with timelines, swipe between days (touch) or arrow keys, wave edges on the banners.
- **Personal itineraries**: per person, "✓ I'm in / Skip" on every stop (a Pass vote = skipped by default), "+ Add your own
  plan" per day (time/what/note, slotted in by time), Join/Leave other people's plans, a "Doing their own thing" box per
  day, and tap a name on Home to view their week. Shared via the KV store (`lpi_<slug>`, base64 JSON) + localStorage.
- **Voting** on activities (In / Maybe / Pass, live leaderboard), with option photo strips (operator photos).
- **Map** with category pins, a fly-to rail and a **Map / Satellite** switch.
- **Ambient + tactile**: palm-frond shadows, bougainvillea petals (light) / bio-bay sparkles (dark), card tilt with sheen,
  a cursor petal trail, a scroll progress bar, haptic `buzz()` + press states, tap-to-glow in dark mode.
- **Eggs**: 5 hidden coquís (Golden Coquí + chirp), the iguana (tap the countdown 5×), the salsa break (long-press the brand).
- **Photo plates** + lightbox, credits footer.
- **Search for everything** (`src/features/10-search.*`): a 🔍 button in the top bar (it gets a "Search ⌘K" label at
  ≥1480px), ⌘K / Ctrl+K / "/" on desktop. It opens a full-screen sheet on phones and a centred panel on desktop. It indexes
  days, stops, activities + options, dinners / casual / nightlife, places, booking, packing + weather, people, house facts /
  notes / rooms / money, flights and getting around, plus the pages, dark mode and the coquí hunt. It ignores accents
  (Loíza = loiza). Results are grouped by their best hit, with matches highlighted; ↑↓ ↵ esc work, and you can swipe the
  bar down to close. Picking a result jumps to the tab/day, scrolls the item under the bars and pulses it (`.sj-pulse`).
  Places also fly the map. "tour" / "help" / "show me around" go to the walkthrough. API: `window.SJSearch.{open,close,jump,pulse}`.
- **"Show me around" walkthrough** (`src/features/20-tour.*`): `#gateTour` under the gate's Enter button, plus the search.
  It has 14 spotlight steps: gate names → Your trip → crew → day chips → In/Skip → add your own plan → vote leaderboard →
  rooms → flights → map → dinners → booking → packing → coquís + ⌘K. The copy is personalised (Noah collects the money,
  Anna N. chases the Splitwise, Maddie/Reyna's group rate, your open booking items, the votes you still owe).
  - Dimmed backdrop with a cut-out; on phones the card is a bottom sheet.
  - Next/Back/Skip, ←/→/Enter/Esc, and on phones swipe left/right (or down to skip).
  - Scrolls are instant. Leaving the tour enters the site. API: `window.SJTour.{start,stop}`.
- **Passport stamps** (`src/features/30-stamps.*`): spend 1s on a day (swiping past doesn't count) and its chip gets a
  postmark (17px, inside the chip's top-right corner) that slams in with a haptic thunk. Stamps are stored per device in `sjStamps`. When all 7 are stamped, a toast +
  confetti. `window.SJStamps.reset()`.
- **Gate sky in real San Juan time** (`src/features/40-gatesky.*`): AST (UTC-4) with NOAA sunrise/sunset for San Juan.
  - Dawn / day / dusk / night gradients in both themes. The sun moves on an arc; at night it's stars plus the moon in its
    real phase.
  - One deadpan line under the countdown (e.g. "10:40 PM in San Juan. La Placita is getting started."). Updates every 30s.
  - Test with `?skyt=21:30` or `?sky=dusk`.
- **Night coquí chorus** (`src/features/50-coqui.*`): a "Night sounds" row on Overview under the coquí card (dark mode only, **off by default**; moved off the floating pill after QA). It's
  synthesised with WebAudio: 5 panned frogs, "co-quí" calls at random intervals, a light echo. It stops in light mode or
  when the tab is hidden. The choice is remembered in `sjCoquiSound`; a remembered "on" resumes on your first tap
  (autoplay rules).

- **A more fun Home tab** (`src/features/90-home.*`, DOM only, no template edits). Order: hero → your-trip card → right-now
  strip → postcards → trip readiness → squad → coquís / secrets / night sounds → facts ticker.
  - **Hero slideshow:** a slow Ken Burns crossfade through hero / elmorro / boat / oceanpark / yunque / sunset. Swipe on
    touch or tap the dots (above the eyebrow). The photo credit follows the current slide. The title and "12 gooners" line
    are kept.
  - **Right now in San Juan:** chunky press-in tiles.
    - Local AST time (ticking).
    - Temperature + conditions and sea temperature, from Open-Meteo forecast + marine (coords only, no key, cached 30 min in
      `sjHomeWx`). Offline it falls back to "~79°, typical for March".
    - Today's sunset.
    - "Frontier leaves in" (days/hours; tapping it opens Flights).
  - **The week as postcards:** the "At a glance" grid is hidden and replaced by a scroll-snapping row of tilted postcards
    (banner photo, date, title, glance). Days you've opened get a "VISITED" stamp, read from `sjStamps`. They straighten and
    lift on press; a tap opens the day.
  - **Trip readiness dial:** the score is 40% people who voted + 25% flights booked + 35% booking checklist. The tagline
    goes from "Barely a trip…" to "This is happening.", with a "What's left →" link to Booking.
  - **The squad:** bigger bobbing avatars, plus Emma / Xander as dashed "maybe" ghosts. A tap wobbles the avatar and opens a
    stats card (votes cast, "I'm in"s, own plans, stops skipped) with "View X's week →", which calls the core's crew click.
  - **Facts ticker:** a slow marquee of true facts (bathrooms 2 / people 12, the 6:54 AM flight back, new moon Mar 8, etc.).
    It pauses on hover or touch. With reduced motion it's a static, scrollable row.
  - **Everyone's color** (`SJ.PBY[slug].color`):
    - **Squad:** big colored bubbles, with each name in its color and a "= teal"-style legend underneath.
    - **Your trip card:** tinted with your color, with a "Your color: pink" swatch.
    - **Postcards:** a row of colored dots for who's in on each day's main stop.
    - **Readiness dial:** 12 dots, filled once that person has voted.
    - **Contrast:** names never sit raw on raw color. Each color gets a text version, darkened (light theme) or lightened
      (dark theme) until it reaches 4.5:1 on the card, exposed as `--pc` / `--pt` / `--ptd`. All 12 measured ≥ 4.5:1 in
      both themes.
  - **"Show me around · Recommended · 1 min" tile** right under the your-trip card. It shows until you finish the tour once:
    20-tour now sets `sjTourFinished` only on Done (Skip doesn't count) and fires `sj:tour-end`. After that it collapses
    to a small "🧭 Take the tour again" link.
  - Skipped from the brief: the polaroid pile.

- **"Tell Griffin" inbox** (`src/features/80-inbox.*`, integrator `_dev/inbox.py`): a chat-style panel where each person
  sends structured requests. Griffin later has Claude "integrate the inbox" (procedure in CLAUDE.md).
  - **Entry points:** a "💬 Tell Griffin" button in the Your-trip card on Home, a "Tell Griffin" tile in the More sheet, a
    floating pill on the House tab ("🛏️ Request a room") and on Flights ("✈️ Add my flight"), an "Add my flight" button
    in Arrivals, and any core element with `data-open-inbox` (value `room|flight|plan|food|other` opens that form; the
    Days/Vote "tell Griffin here" notes use it). Guests get the who-are-you picker first, then the panel opens.
  - **Panel:** a bottom sheet on phones, a centred card on desktop. Your messages are bubbles with Pending / Done ✓ / Noted
    and Griffin's reply under them. Pending ones can be unsent. Five chips open small forms: Room (room tiles from
    `house_layout`, up to 3 roommates, note), Flight (airline, in/out flight #, date, time, "same as the group flight"
    toggle), My plan (day, time, what, note; it also adds to the Days timeline if `SJ.addPlan` ever exists), Food
    (allergies / won't eat), Other (200 chars). Text that looks like a confirmation code needs a second tap to send.
    Griffin also sees "Everyone's requests" (all new messages) at the top.
  - **Live on the site (pending):** House room tiles get a "Requested: names (pending)" pill, or "N requests" in amber.
    Flights gets an **Arrivals** list (name, flight #, landing time, out time). Griffin's Home button shows "N new requests".
  - **Storage:** the KV store rejects URL paths over ~260 chars, so a value can only be ~210 chars. Each person's record
    (`{"m":[{id,t,k,d,x,s}],"r":{id:reply},"c":clearedAt}`, newest 15 kept) is base64url, split into 190-char chunks
    `lpm_<slug>_<i>`, with a header `lpm_<slug>` = `"<chunks>-<fnv32>"` written last (no dots: IIS 404s them). Torn reads
    fail the hash and retry. Writes are read-modify-write + read-back; localStorage `sjInbox` caches everyone,
    `sjInboxSeen` / `sjInboxDel` stop cleared or unsent messages from being re-pushed. API: `window.SJInbox.{open,close,
    all,refresh,sync}`.
  - Screenshots: `_dev/shots/inbox/`.

- **Secrets chip** (`src/features/65-secretchip.*`, after Aspen's eggs chip): a subtle "🐸 3/14" pill showing found / total
  across the 5 coquís + 9 secrets.
  - **Look:** muted, about 28px tall with a 44px tap area, brightening on hover or press.
  - **Placement:** in the top bar before the countdown, but only when the section tabs still fit (≈1600px+); otherwise a small
    pill bottom-left, level with the inbox button on the right. The top bar on phones (320/390) has no room.
  - **Tap:** opens a dropdown (bottom sheet on phones) with:
    - stat tiles: Coquís x/5, Secrets x/9, Golden Ticket 🔒/🎟️;
    - pips for each find;
    - a deadpan note;
    - the next unfound clue, rotating on each open;
    - "See all clues →", which jumps to Home's Secrets card and opens it.
  - **Live updates:** the chip pulses and ticks up on each find. 60-eggs2 now fires `sj:secret` and exposes
    `SJEggs2.meta() / coqs() / gold()`.

- **Spanish lock** (`src/features/05-lang.*`, dictionary `data/es.json`). **OFF by default**: see CLAUDE.md for turning it on
  (`lpl_on` = `1` or `LANG_LOCK_ON`), resetting (`lpl_unlock` = `-`) and the `?lang=en` / `?langlock=1` overrides.
  - **While on:** every visible string is translated to Puerto Rican / Latin American Spanish in the DOM.
    - 1,487 exact strings + 62 patterns, with a WeakMap of originals so English restores instantly.
    - A MutationObserver, batched per frame, translates anything added later.
    - Sets `<html lang="es">`.
  - **The English note:** a slim English banner under the top bar, plus the same note on the gate. "How it works" opens an
    English explainer sheet. All of it is `data-no-translate`.
  - **Unlock:** the button writes `lpl_unlock` = `<slug>~<ts>` and reads it back. Then everyone gets English by default,
    plus a one-time toast "🇺🇸 Noah unlocked English for everyone.".
  - **ES / EN switch after the unlock:** in the top bar on desktop, in the More sheet on phones.
  - **Polling:** `lpl_unlock` is read on load, every 60 s and on focus, only while the lock is on.
  - **Coverage (Nov 30, headless at 390 + 1280):** 98.6% of visible letters on average, 99–100% on every tab.
    What stays English: search result snippets (cut up by `<mark>` highlights; search also only matches English words),
    photo-credit titles, and proper nouns.
  - **Hunt (spoilers).** Riddles are in the "Búsqueda" card on Home (Spanish only). The next riddle shows after each key.
    After 2 min without progress, a Spanish hint appears. Keys are 44px 🔑 buttons, `.lang-key`, faded with a slow wiggle,
    and only the current one exists.
    1. "Donde se juntan los doce cada noche…": **The House → floor plan → Afuera (Outside)**, on the pool.
    2. "La fortaleza que mira al mar el domingo…": **Days → Sun (d1) → the El Morro stop** (`s1-morro`), next to its title.
    3. "El último día, antes de que salga el sol…": **Days → Fri (d6) → the first stop** (`s6-alarm`), next to its title.
    - After 3 keys, a big "🔓 Desbloquear inglés para todos" button appears (confetti).
  - **API:** `window.SJLang.{state, lang, setLang, refresh, translate, hint, resetKeys}`.
  - **Screenshots:** `_dev/shots/lang/`.

- **Rethink pass (Nov 30)**: 4 modules, read-only except via existing core controls. Write-up: `RETHINK.md`. Screenshots:
  `_dev/shots/rethink/`.
  - **Decided vs open** (`src/features/91-decided.*`): a board on Home, above Trip readiness.
    - It shows Locked / Leaning (7 of 12 voted the same way) / Open for the house, flights, rooms, each activity, the
      nights poll, the private-room dinners and the checklist.
    - Each row has a filter chip, "Waiting on …" names and "You haven't voted", and a tap jumps to where you fix it.
    - When something newly locks or hits a majority, you get confetti + buzz + a toast (per device in `sjDecSeen`; the
      filter is saved in `sjDecFilter`).
    - API: `window.SJDecided.{render,items}`.
  - **Next up** (`src/features/92-nextup.*`): a card under Your trip.
    - During Mar 6–12 it moves to the top of Home and shows live Now + Next with a progress bar.
    - Before the trip it shows the first stop plus a "Scrub the week" slider with ‹ › stop buttons and haptic ticks.
    - It's personal: your skips are removed, and your own and joined plans come in from `sjPersonal`.
    - Test live mode with `?now=2027-03-08T13:00` (San Juan time).
    - API: `window.SJNextUp`.
  - **Swipe to vote** (`src/features/93-swipevote.*`): a gradient button at the top of the Vote tab opens a card deck.
    - Right = I'm in, left = Pass, up = Maybe. There are also buttons, ← ↑ → keys, Undo and an end card.
    - It has no storage of its own: it clicks the core `.vb` buttons, so `castVote()` saves.
    - API: `window.SJSwipe.{open,close}`.
  - **Compact days** (`src/features/94-compactdays.*`): a Full / Compact switch in each day's swipe-hint row
    (`sjDaysCompact`, off by default).
    - Compact shows the time, title, pills, price, "N in" and I'm in/Skip; tap a stop or ⌄ to open it.
    - Search jumps open folded stops.
    - API: `window.SJCompact.{set,on}`.

## Eggs (spoilers)

There are 14 for the Golden Ticket: the 5 coquís plus 9 secrets from `src/features/60-eggs2.*`, all picked by Griffin.
Dropped on Nov 30 and removed from the code: bag fee, Spirit search, dictatorship vote, LARP level, wheels down, piragua,
Medalla. There are no typed codes or key sequences.
- **Storage:** finds are per person in `sjSecrets` = {slug|"guest": {id: ts}}. The coquís still come from the core's
  per-device `sjEggs`.
- **The Secrets card** sits on Overview under the coquí card. It shows found / total, a meter, and "???" plus a clue for
  anything unfound.
- **Sound:** the cannon boom only plays if the coquí sound toggle is on.
- **API:** `window.SJEggs2.{list,found,count,find,force,reset}`.

| # | Secret | How to trigger | What happens |
|---|---|---|---|
| 1 | Low plane | Tap the gate's sky / sun / moon 3× | A jet skims the houses. "That's how close the airport is." |
| 2 | Your file | Tick "Pay Noah back" on Booking | "Noah has updated your file." |
| 3 | Power cut | Toggle dark mode 5× within 6 s | Blackout flicker, then "Generator's on. The house has one." |
| 4 | Cannonball | Tap the house (pool) photo on Lodging 3× | Splash ripples. "No diving. It's in the house rules." |
| 5 | El Morro | Long-press the Sunday (Old San Juan) banner or the El Morro photo | Cannon boom (if sound is on) + a small screen shake |
| 6 | ¡Wepa! | Shake the phone. iOS, and newer Android Chrome that gates motion behind the same permission API, need "Allow shake" in the Secrets card first. Laptops: shake the cursor left-right fast, so desktop users can still get all 13 | Giant "¡WEPA!" + confetti |
| 7 | Bio bay ring | Dark mode: draw a circle with a mouse, or on touch hold your finger ~0.2 s and then draw (the page stops scrolling for that gesture). Works over cards and buttons; the stroke doesn't click them | A glowing teal ring where you drew it |
| 8 | Headcount | Tap "12 gooners on an island." 12× | "Headcount: k of 12" while dots fill a little island, then "12 of 12. Nobody missed the flight. Yet." |
| 9 | Water balloon fight | Clean, fast taps (< 650 ms apart, no drag or scroll) on anything that isn't a control. Cards, text and the hero count. Links, buttons, inputs, `[data-*]` actions, the map, the bars, day chips, sheets, the lightbox, photos in carousels and house tiles (`.hroom`, `.house-hero`, `.hslide`) don't. Modelled on Aspen's snowball fight | Balloons start on the 4th fast tap (so normal reading taps don't throw any): pastel balloons arc up from the bottom and splash (droplet burst + ripple + falling drops, gone in ~1.8 s). The 10th is a giant one where you tapped: "Water balloon fight. Nobody's dry." Splashes glow teal in dark mode; with reduced motion there's no arc, just the splash. |
| + | Coquís (5) | The core's hidden frogs | (core) |

- **Golden Ticket (all 14):** big confetti and a gold "ADMIT ONE" ticket with your name, plus a **gold mode** toggle that
  turns the site's accent gold (`html.sj-gold`, saved per person in `sjGold`).
- **Not verified:** the generator and "no diving" lines come from the listing / house rules as relayed in chat. Check them
  once `house_layout` lands in trip.json.
- **Floor plan** (`src/features/70-floorplan.*`): a hand-drawn SVG plan in The House tab, right before "Who sleeps where".
  A big Upstairs / Downstairs / Outside switch (sliding thumb, floors lift/drop in, off with reduced motion; choice in
  `sjFloor`). Tap a room: press state + `buzz(8)`, it lights up coral, and a card shows its photo (opens the lightbox), beds,
  sleeps N, the bathroom guess and who's in it. "Open the room →" (or a second tap) opens the existing room sheet via a
  `data-room` / `data-space` button. A room's `who` in house.json shows on the plan (truncated) and in the card. Colours are
  all theme variables, so it works in dark mode. Re-inserts itself if `#lodging` re-renders (MutationObserver, idempotent).
  `window.SJFloorplan.refresh()`.
  - **How the layout was inferred:** the front photo shows an ochre half + a stone half, white side gates on both sides and
    no front door, so there are two side-gate entrances: A on the left = downstairs, B on the right = the separate stair up.
    Upstairs, the stone half has an open loggia, and the upstairs living room's sliding doors open onto a balcony, so that
    room is at the front. Downstairs, the living room has the shuttered street window, the kitchen is behind it through the
    3-stool breakfast bar, and a hall runs back on the right (f1_living_1). Yard: backyard_2 shows the concrete patio, a
    turf pad + pergola at the far end with hedges and planters, and the black mesh pool fence on the left. In pool_1..4, the
    pool sits in turf, the peacock mural is on the wall at the pool's near end (it reflects in the water), a raised
    planter/fountain block is on the far wall, and the loungers + red umbrella are at the other end, with string lights.
  - **Guesses (marked ? or "guess"):** which room sits where along each hall, the bathroom sharing (all downstairs rooms
    use the downstairs bath, all upstairs rooms the upstairs one), the washer/dryer, the back door, and the BBQ spot (listed,
    never photographed). To scale since Dec 7 (28 svg units = 1 m, 1 m grid; outer walls measured, rooms from the photos);
    furniture is drawn from `FURN` (metres), the same data the 3D model builds.
  - **Outside view redrawn (Dec 7, from Griffin's newest top-down satellite view):** the old plan had the pool down the east
    side with the mural at the house end. The satellite shows the real layout: patio across the full width behind the house
    with the turf pad + pergola in its east half; a mesh fence across the yard (gate at the east end); behind it the pool
    zone across the back of the lot, pool long side running away from the house, west of centre; peacock mural along the
    west wall (pool_1 looks west at it, head at the patio end); fountain planter on the back wall; loungers + umbrella on
    the strip east of the pool against a light-blue single-storey back building (louvred window, pool rules); and a
    driveway strip down the east side from gate B. New tappables `odrive` and `oannex` (both carry "?": covered or open,
    and who owns the back building, are unknown).
  - Screenshots: `_dev/shots/floorplan/`.
- **House in 3D** (`src/features/71h-house3d.*`, `media/house3d/`): Three.js r160 (jsdelivr, SRI) block above the floor plan,
  lazy-loaded. Outside / Lift floors / Upstairs / Downstairs, orbit + pinch, Street / Yard / Top cameras, full screen, sun
  slider for Mar 8 with pool sun %, night lighting in dark mode. Tapping anything shows the floor plan's own card
  (`SJFloorplan.card(id)`). Footprint, height, orientation and neighbours are measured from Google 3D tiles; the backyard
  layout (`M.yard`) from the newest satellite view; details from the listing photos. Notes + numbers: `_loop/HOUSE3D.md`.
  Furnished at real sizes (FURN). **Walk through**: first person at 1.6 m, 14 guided stops (street → front gate → front door → inside first) with Back/Next or a free walk
  (WASD/arrows + drag to look around and up/down, R/F tilt, Mouse look pointer lock on desktop, thumb pad + tap-to-walk on phones, full screen on phones); walls and furniture block you,
  stairs climb between floors; free walk names the room you're in. API `SJHouse3D.walk(i)` / `walkExit()`.
  No street door (Street View Dec 2024 + listing photo): the front door is on the west side through the left gate; door B
  (upstairs) is off the driveway through the right gate. Both labelled in the Outside view, plans and walk.
  Stairs: one enclosed straight flight up the east wall from door B on the driveway (no inside link to downstairs);
  spot is a guess, marked ?. Check: `node _dev/house3d_reach.mjs` (flood-fills the walk grid from the street: every room
  on both floors reachable, every door 0.9 m clear both sides, every tour stop clear; exits 1 on failure;
  `SJHouse3D.reach()`).
  **Walk to the beach** (button by the compass): lazy-loads `media/house3d/beach3d.js` + `beach3d.json` (~75 KB, built by
  `python3 _dev/beach/build_beach.py` from gitignored inputs in `_loop/beach/`) only on tap. The real 438 m route: front gate →
  west on Calle Loíza → north up Av. Las Américas (east sidewalk) → across the coast road → sand → water. 10 stops that glide
  along the streets, a distance / minutes-left bar, free walk (buildings block you, knee-deep stops you), a Map overview with
  a you-are-here pin. 137 OSM buildings at tile-measured heights with tile roof colours, one canvas ground texture (roads,
  sidewalks, park, courts, track, sand), instanced trees/palms/cars/lamps, a cheap wave shader (swash + foam, sun glint from
  the sun chips), ocean to the north. ~8 draw calls, ~63k triangles. Far from the house the furnished model is swapped for a
  box. API `SJHouse3D.beach(i)`, `beachMap(on)`. Notes: `_loop/BEACH3D.md`. Also: the site top bar is hidden in 3D full screen.

## Core hooks needed

- **`SJ.addPlan({d, t, n, x})`** (from the inbox, 80-inbox): add an own plan to the current person's personal itinerary
  (the core's `ME_DATA` + `pSave()` + `personalize()`). The inbox's "My plan" form shows an "Also add it to my Days
  timeline" toggle only when this exists.
- **KV value limit (bug in the core):** keyvalue.immanuel.co returns **400 for any URL path over ~260 chars**, so a value
  can be at most ~214 chars (`lpm_griffin` measured: 214 OK, 216 → 400). The personal-itinerary writes (`pPut`, key
  `lpi_<slug>`) send the whole record as one value, so anyone with more than one or two own plans or skips will silently
  fail to save. Fix by chunking like the inbox does (header + `_<i>` chunks), or move to Firebase.

## Next (in order)

1. **Shared booking ticks** (they're per device now). Move to Firebase like Aspen, or reuse the KV store.
2. **Move votes + personal plans to Firebase** if keyvalue.immanuel.co keeps flaking (503s / CORS on some reads; retries
   are in).
3. **Beli scores** for the dinner picks (`beli-lookup` skill; needs iPhone Mirroring, so it takes over Griffin's screen).
4. **Group texting** from the site? No. Texts go through `~/code/sanjuan-texts/send.py` (private, not on the page).
