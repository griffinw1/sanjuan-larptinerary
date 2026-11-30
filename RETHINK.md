# RETHINK: the Larptinerary as a friend on an iPhone (Nov 30, 2026)

I used the live site in a headless Chrome at 390×844 (touch) and 1280×900, in light and dark, as Tony. Screenshots are in `_dev/shots/rethink/`.
The `*_s0..s2.jpg` sheets are every tab as it was before this pass. The other files show the new modules.

Short version: the site is rich, tactile and fun, but it answers "what's in here?" well and "what do I need to do or know right now?" badly.
Decisions are spread across five tabs and four storage systems. The two long tabs (Days, Food) make you scroll past detail you don't need yet.

Ranked by impact. Effort: S = under an hour, M = an afternoon, L = a day or more. **[core]** = it needs a change to `src/template.html` or the data, which I didn't touch.

---

### 1. No single "what's decided, what's open" view
- **Now:** to find out where the trip stands, you'd check the house (Lodging), flights (Travel), rooms (Lodging, two drafts), six activity votes (Vote), the nights poll (Vote), option thumbs (Vote), restaurant thumbs (Food), and the checklist (Booking, per device). Readiness on Home is one number with no breakdown of what's blocking.
- **Why it matters:** with 12 people, "is the boat happening?" gets asked in the chat ten times a day. Griffin also needs to see who hasn't voted, so he can nag them.
- **Change:** one board on Home with Locked / Leaning / Open, who you're waiting on, and a tap that jumps to the place you fix it.
- **Effort:** M. **BUILT** as `91-decided`.
- **[core] follow-up:**
  - Add an explicit `decided: "yes" | "no"` per activity in trip.json, so Griffin can lock a vote even before it's booked (the board would show it as Locked).
  - Fire an `sj:votes` event from `loadVotes()` / `castVote()`, so modules don't have to poll `SJ.votes()`.

### 2. No "today" mode for the trip itself
- **Now:** on Mar 8 at 1 PM you open the site and land on a hero slideshow, the weather, and the tour tile. To find what's next you go Days → swipe to Mon → scroll past 6 cards.
- **Why it matters:** during the trip this site is a remote control. Questions like "when's the van?" and "where's dinner?" need a 2-second answer.
- **Change:** a Next-up card at the top of Home (Now + Next + countdown + "Open Mon"), personal to you (your skips are removed, your own and joined plans are included).
  - Before the trip, it's a "scrub the week" slider: drag through the trip to preview it, with a haptic tick on each stop.
- **Effort:** M. **BUILT** as `92-nextup`.
- **[core] follow-ups:**
  - During Mar 6–12, open the site on Days at today instead of Home.
  - Stop times have no AM/PM, and `dayMinutes()` reads Monday's out-of-order "1:45 / 12:30" as 12:30 *AM*. Store 24h times in trip.json, or reorder Monday's stops.

### 3. Voting is scattered across four systems on three tabs
- **Now:** the In/Maybe/Pass votes (`lpv_`), the nights poll (`lpq_`), per-option thumbs (`lpo_`) and restaurant thumbs (`lpr_`) are four mechanics with four storage keys.
  - They live on the Vote tab (three of them) and on Food + Days (the thumbs).
  - The "6 plans still need your vote" badge counts only one of them.
  - Each activity card is about 1,500px tall on a phone, so voting on all six is a long scroll.
- **Why it matters:** the votes that decide bookings (In/Maybe/Pass) are buried under the poll and long cards. People who only want to say yes or no bail.
- **Change:**
  - A swipe deck for the six votes, about 10 seconds total. It drives the existing `.vb` buttons, so it adds no new storage.
  - Longer term, one "Your votes" inbox that lists every open question (activities, the nights poll, unanswered option/restaurant thumbs) and counts them all in the badge.
- **Effort:** deck S–M, **BUILT** as `93-swipevote`. Unified inbox: M **[core]**, because the badge lives in the core.

### 4. The Days tab is too long to scan
- **Now:** a single day is about 6,000px at 390px wide. Each stop card stacks:
  - the description and chips
  - links and a photo strip
  - the I'm in/Skip control and who's in
  - thumbs, price + "unconfirmed", Menu/Map, and the "Hours, groups, what to order" details
- **Why it matters:** before the trip people skim ("what are we doing Tuesday?"). During it they need the time and place. The detail is great, but it shouldn't be the default.
- **Change:** a Full / Compact switch on each day.
  - Compact shows the time, title, Definite/Vote/Booked, price and "N in", plus the I'm in/Skip control. Tap a stop to open just that one.
  - A search jump into a folded stop opens it.
- **Effort:** S. **BUILT** as `94-compactdays`.
- **Suggestion:** make Compact the default on phones once people have seen it. It's off by default so the tour's In/Skip step and current habits don't change.

### 5. Nine tabs, and the bottom bar hides the useful ones
- **Now:** the phone bar shows Home · Days · Vote · Map · More. House, Flights, Food, Booking and Packing all sit behind More, which is a sheet of 7 tiles.
  - Food is the second-biggest tab and gets used daily on the trip, yet it's two taps away.
  - Map is in the bar but gets used rarely before the trip.
- **Why it matters:** "where are we eating" is the top trip-time question.
- **Change:**
  - Before the trip: Home · Days · Vote · Food · More (Map moves into More).
  - During the trip: Home · Days · Food · Map · More (Vote moves out, since it's moot by then).
  - Merge Packing into Booking as a "Before you go" tab: both are checklists of things to do before Mar 6.
- **Effort:** S–M **[core]** (`#bottombar`, `buildNav`).

### 6. The first visit is a lot
- **Now:** the gate (countdown, sky, a 12-name grid, an explainer, tips) → Home with a slideshow, the your-trip card, the tour tile, weather tiles, postcards, readiness, squad, coquís, secrets, night sounds and a ticker. That's 15 sections before anything is asked of you.
- **Why it matters:** the two things we need from each friend this week are **buy your flight** and **vote**. Both are in the your-trip card, but it's competing with everything else.
- **Change:**
  - After you pick your name, show a 3-item "Do these first" sheet (flight, pay Noah, vote), each with one button.
  - On Home, collapse coquís / secrets / night sounds / ticker into one "Extras" card at the bottom.
- **Effort:** M **[core]** for the gate; the Home collapse could be a module.

### 7. Booking ticks are per device, so "done" means nothing to anyone else
- **Now:** big ticks save to `sjTicks` on this phone only. Only items with `done:true` in trip.json show as done for everyone.
  - Tony ticking "Buy your flights" tells nobody anything.
  - The readiness dial counts flights as "Not booked" no matter what.
- **Why it matters:** "who still hasn't bought a flight?" is the single most important question this week.
- **Change:** per-person shared ticks for the personal items (flights, pay Noah, REAL ID), stored like the votes (`lpb_<slug>`, short dot-free codes such as `flights~payback`).
  - Show a 12-face "booked" row on the flights item and feed it into the Decided board and the readiness dial.
- **Effort:** M **[core]** (renderBooking + readiness), or a module if the core exposed a `sj:tick` event.

### 8. The Food tab duplicates the Days tab
- **Now:** every dinner appears twice: as a Days stop (with full restaurant details, thumbs, Menu/Map) and as a Food card (the same details). The Food tab adds private-room cards, a by-night list, casual spots and nightlife, all at full height. On a phone it's over 12,000px.
- **Why it matters:** information overload, and two places to keep in sync.
- **Change:**
  - Days stops show the restaurant name, time and price, plus a "Details →" link to the Food card.
  - Food becomes the one deep reference, with collapsible sections: By night (open) / Private rooms / Casual / Nightlife (closed).
- **Effort:** M **[core]**.

### 9. Personal plans have a silent-failure risk
- **Now:** the core's personal itinerary writes (`lpi_`) now chunk, which is good. But the "Saved on this phone" note only appears after a write fails, and the store throws 503s and CORS errors regularly. The deck, polls and thumbs each run their own retry loops with their own toasts.
- **Why it matters:** someone skips the boat, the write fails quietly on hotel Wi-Fi, and the group plan still counts them in.
- **Change:**
  - One sync status in the top bar (a cloud icon: synced / saving / offline + retry) shared by every writer.
  - Then move the store to Firebase as Aspen did (already in Next #2).
- **Effort:** S for the shared indicator (needs an `SJ.syncState` API **[core]**); L for Firebase.

### 10. Pull-to-refresh: don't build it
- **Considered:** custom pull-to-refresh for votes.
- **Why not:** iOS Safari and Android Chrome already pull-to-refresh the whole page, which reloads the votes. A custom one would need `overscroll-behavior:none` on the body (a core change) and would fight the native gesture and the day swipe.
- **Change instead:**
  - Show a small "Updated 2 min ago · ↻" next to the Decided board and the Vote leaderboard.
  - Re-fetch on `visibilitychange` (the core does this only for dirty writes, not reads).
- **Effort:** S **[core]** (loadVotes on focus if more than 60 s stale).

---

## What I built (all in `src/features/`, no core or data edits)

| Module | What it does |
|---|---|
| `91-decided.js/css` | "Decided vs open" board on Home, above Trip readiness. It reads `T.booking`, activities, `SJ.votes()`, the nights poll's `sjNights` cache, flights and room drafts.<br>Locked / Leaning (a majority of 7 of 12) / Open, with a filter, a progress bar, "Waiting on …" names, "You haven't voted", and tap-to-jump.<br>Confetti + buzz + toast when something newly locks or hits a majority. Read-only. |
| `92-nextup.js/css` | "Next up" card. During the trip: live Now + Next, a progress bar and a countdown; it moves to the top of Home.<br>Before the trip: the first stop, plus a "Scrub the week" slider with ‹ › stop buttons and haptic ticks.<br>Personal (skips removed, your own and joined plans included). `?now=2027-03-08T13:00` forces live mode for testing. Read-only. |
| `93-swipevote.js/css` | "Swipe to vote · N left" button at the top of the Vote tab, which opens a card deck: right = in, left = pass, up = maybe. There are also buttons, ← ↑ → keys, and Undo.<br>Every vote clicks the existing `.vb` button, so `castVote()` does the saving and read-back. `window.SJSwipe.open()`. |
| `94-compactdays.js/css` | A Full / Compact switch in each day's swipe-hint row (`sjDaysCompact`).<br>Compact stops show the time, title, pills, price, "N in" and I'm in/Skip; tap one (or ⌄) to open it. Search jumps unfold their target. `window.SJCompact`. |

**Verified** at 390 (touch), 320 and 1280, in light and dark:
- No horizontal scroll. No console errors beyond the known keyvalue 503/CORS noise.
- The deck was tested with real touch swipes and taps, with every store write intercepted in the test page. Nothing was written: Tony's `lpv_/lpq_/lpo_/lpr_/lpi_` keys were read back afterwards and are still empty.

## Core changes I'm asking for (summary)
1. An `sj:votes` event after votes load or change (#1, #3).
2. 24h stop times or a reordered Monday, which fixes `dayMinutes()` (#2).
3. Open on Days → today during the trip (#2).
4. Bottom-bar contents by phase; merge Packing into Booking (#5).
5. A post-gate "Do these first" sheet (#6).
6. Shared per-person booking ticks (#7).
7. Dedupe Days vs Food restaurant detail (#8).
8. One shared sync indicator (`SJ.syncState`) (#9).
9. Re-read votes on focus if they're stale (#10).
10. Optional: an explicit `decided` field per activity in trip.json (#1).
