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
| 6 | ¡Wepa! | Shake the phone (iOS: tap "Allow shake" in the Secrets card first). Laptops: shake the cursor left-right fast, so desktop users can still get all 13 | Giant "¡WEPA!" + confetti |
| 7 | Bio bay ring | Dark mode: draw a circle (finger or mouse) on empty page space | A glowing teal ring where you drew it |
| 8 | Headcount | Tap "12 gooners on an island." 12× | "Headcount: k of 12" while dots fill a little island, then "12 of 12. Nobody missed the flight. Yet." |
| 9 | Water balloon fight | Tap fast (each tap < 650 ms apart) on EMPTY page background: not buttons, links, cards, chips, photos or the map. Modelled on Aspen's snowball fight | From the 3rd tap, pastel balloons arc up from the bottom and splash (droplet burst + ripple + falling drops, gone in ~1.8 s). The 10th is a giant one across most of the screen: "Water balloon fight. Nobody's dry." Splashes glow teal in dark mode; with reduced motion there's no arc, just the splash. |
| + | Coquís (5) | The core's hidden frogs | (core) |

- **Golden Ticket (all 14):** big confetti and a gold "ADMIT ONE" ticket with your name, plus a **gold mode** toggle that
  turns the site's accent gold (`html.sj-gold`, saved per person in `sjGold`).
- **Not verified:** the generator and "no diving" lines come from the listing / house rules as relayed in chat. Check them
  once `house_layout` lands in trip.json.

## Next (in order)

1. **Shared booking ticks** (they're per device now). Move to Firebase like Aspen, or reuse the KV store.
2. **Move votes + personal plans to Firebase** if keyvalue.immanuel.co keeps flaking (503s / CORS on some reads; retries
   are in).
3. **Beli scores** for the dinner picks (`beli-lookup` skill; needs iPhone Mirroring, so it takes over Griffin's screen).
4. **Group texting** from the site? No. Texts go through `~/code/sanjuan-texts/send.py` (private, not on the page).
