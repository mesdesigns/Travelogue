# Project Grill: Travelogue (flow, layout, design, terminology; no backend)

## Verdict
The core idea is clear and the planning model (idea → activity → stamp → booklet) is good. The app currently promises more than it does: screens for accounts, sync, partner and reminders exist without a backend, and the "unstamped activities go back to the pool" flow is promised on screen but not implemented. Biggest problem: the data model (ideas live on a single trip, stamps are a plain flag) does not match the product you described (a pool shared by trips of the same colour, stamping rules by day). Biggest strength: your answers are consistent once the contradictions are removed, and the visual system (trip colours, motion tokens, accessibility rules) is already deliberate.

## Scorecard
| Topic | Rating | Reason |
|---|---|---|
| Purpose / MVP scope | Okay | MVP is the goal, but non-MVP screens still ship |
| Navigation / flow | Weak | Main button means three things; back behaves differently per tab |
| Terminology | Weak | idea/activity/stamp used loosely in UI strings; "conclude" vs "create booklet" |
| Data model vs product | Critical | Pool per colour, future-day stamping rule and link field do not exist |
| Layout / design | Okay | Consistent system; hard-coded colours and a heavy settings header |
| Accessibility | Okay | Rules are strong; contrast of light trip colours unchecked |
| Honesty of UI (no false success) | Critical | Sync/Connected/reminders and the skipped-ideas promise |

## What needs work (by severity)
**Critical**
1. **Skipped activities go to the wrong place.** On conclude, `BookletCreateView` copies unstamped activities into the *concluded trip's own* idea list, which is frozen with the booklet and never seen again. (An earlier version of this file wrongly said nothing moved at all.) The screen promises they go back to the idea pool. Fix: build a per-colour pool, move unstamped activities there on conclude; show the pool in Manage trips (visible and deletable), include it in backup and wipe.
2. **Future-day stamping is not blocked.** Rule (Q22, Q6, Q21): only the trip's days can be stamped, today only; past days are collapsible catch-up lists; future days and days outside the trip are greyed. The Stamps tab currently lists everything.
3. **Dead account/sync/partner UI.** Decision (Q2): remove Server, Connected, Sync, partner, invite and delete-account entries for users without an account; show a Settings note: data lives only on this phone and is lost if the browser data is cleared or the app is uninstalled; sign up to back up.

**Major**
4. **Colour means place** (Q20/37). Fragile: recolouring or deleting the last trip of a colour affects the pool. Decide and document the rules.
5. **Main button.** Today: becomes "Add activity" (default: today, current slot). Settings only via Home on every tab. Remove the profile button from Today.
6. **Sorting.** Wheel: by date (soonest first, also inside colour groups) by default; small labelled button (44px) switches to grouped by colour; groups ordered by earliest upcoming trip. Persist the choice. The wheel opens on the last opened trip.
7. **Restore.** Hidden in Settings; brings back a live, editable trip *without* the activities already moved to the pool. "View booklet" is separate and read-only. Never call it "reopen". Past/restored trips may get a visual indicator or filter in the wheel.
8. **Terminology in strings.** Stamps/booklet strings say "ideas stamped"; the thing stamped is an activity. One word for conclude/create booklet.
9. **Booklet export.** Missing. Images and PDF.
10. **Today.** Whole day list with focus on the current time; to-dos are for organising (packing, tickets). Verify the current-time focus exists.
11. **Shared trips (later, needs server).** Stamps are shared, one booklet. Either partner can request conclude; the other confirms in a pop-up; it stays pending, can be cancelled by the requester, and both can edit meanwhile.

**Minor**
12. Remove Currency, Distance, Temperature (Q6, Q13). Grey out German/French/Japanese and Reminders ("coming soon"). Add a link field (Google Maps) to activities. Replace hard-coded `#2b241d`, `#e3ddd5`, `#aaa`, `#9a9086` with tokens; `text-black` → `ink`. Shrink the Settings map hero for no-account users. Check contrast of teal and pink trip colours with white text.

## Contradictions and weak answers
- Q19 said soonest-first vs "newest first" in an earlier answer: resolved to soonest first.
- Q10: restore was "treated like any trip" then "read-only"; resolved: restore = live, view booklet = read-only.
- Q16 (own stamps) reversed in Q17 (shared stamps) because of complexity.
- Colour sorting was described as existing; the code sorted by date only.
- Stamps "won't reappear for the same place" has no location data; replaced by the per-colour pool.
- Correction: the first version of this file said concluding moved nothing; in fact it copies skipped activities onto the concluded trip's own ideas (finding 1).
- Q20 ("?") and the first answer on Q16 (tab names) were not justified directly.

## Unanswered / unknown (risks)
- Conflict rule when two partners edit offline (Q27/44).
- Date source for "today" when the phone date or timezone is wrong (Q40).
- What the "same colour" pool does when a trip is recoloured or the last trip of a colour is deleted.
- Persistence of the sort choice and which exact controls look like (decided by me: persist, labelled).

## Strengths
Clear mental model of the planning flow; accessibility and motion rules written down; trips as colour-coded cards; hold-to-confirm for destructive actions; strings in per-area files; a restore safety net.

## Prioritized action plan
1. Remove sync/account/partner/currency/units settings; add the "not backed up" note; grey out languages and Reminders.
2. Make Today's button "Add activity"; settings only via Home.
3. Block stamping outside today; collapsible past-day lists; greyed future and out-of-trip days.
4. Rename strings: stamp activities, not ideas; one name for conclude.
5. Per-colour pool: data model, carry-over on conclude, Manage-trips screen, backup/wipe.
6. Sort modes with a labelled 44px button.
7. Restore in Settings vs View booklet.
8. Booklet export (images, PDF); activity links.
9. Replace hard-coded colours; check trip colour contrast.

## Open questions for later
Partner conflict rules; real device test on Android for the homescreen app; whether per-colour pool matches how people actually name and colour trips; reminders once a server exists.

## Glossary
- **Trip**: a card on the wheel; opening it makes it the main content.
- **Idea**: something you want to do; lives in the idea drawer / pool.
- **Activity**: a concrete idea with a day and a time slot (morning, afternoon, evening).
- **Stamp**: an activity you finished, marked by you; shows in the booklet.
- **Booklet**: read-only archive of a concluded trip; exportable as images and PDF.
- **Conclude**: turn a trip into a booklet (shared trips: needs the partner's confirmation).
- **Restore**: bring a concluded trip back as a live trip (hidden in Settings).
- **Planner**: subpage of a trip for getting ideas going and placing them on days.
- **Day chip**: the date chip in the Planner day strip (the "1st day" label is a day badge).
- **Ticket card**: top card on Today with days to go or "Day N of M"; tap to edit the trip.
- **Wheel**: the trip wheel on Home.
- **Profile**: the username/server section at the top of Settings.
- **Travel partner**: the person you share one trip with (link or code).
