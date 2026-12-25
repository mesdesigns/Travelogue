# UI jump / motion / visual audit (Dec 2026)

Method: Playwright + `layout-shift` observer against the dev server, Chromium, fresh browser profile (no real data), viewports
375x667, 430x932, 820x1180 (touch), 1280x800, 1920x1080. 15 routes on load, plus these interactions on phone, tablet and desktop:
Days/Stamps tab switch, Edit/Done, picking days in the dial, Ideas chip, Home carousel arrows, Settings sub-pages.

## Fixed (proven)
- **Dock pill animated `left`** (BottomNavbar): every tab switch re-laid out the page (CLS ~0.005 per switch). Now `transform: translateX`.
  Test: `tests/e2e/dock-indicator.spec.ts` (fails on the old code with a 0.0054 layout shift, passes now).

- **To-do rows snapped** (DaysView): adding or finishing a to-do moved the add-field and the "Completed" button below it by a whole
  row (60px) in a single frame. Rows now grow in / fold away (grid rows 0fr <-> 1fr), so the rest glides (max step 11-12px per frame).
  Test: `tests/e2e/todo-glide.spec.ts` (old code: one 60px frame step, both cases; new: <= 12px).

## Measured and fine
- Zero layout shift on load for all 15 routes x 5 viewports, no horizontal overflow, no console errors.
- Tab switches, Edit/Done, Home arrows and settings navigation: no shift (apart from the dock pill above).

## Not changed, documented
- **Day change moves what is below the list** (Edit/Done button, to-dos): content height follows the number of activities. It is normal
  flow, not a bug; a min-height would only add empty space. Say if you want a fixed-height list area.
- **Edit plan on phones opens the Ideas drawer, which covers the Done button** (it is reachable by closing the drawer or the dock
  shortcut). By design per CLAUDE.md, but a user looking for "Done" must first close the drawer.
- **Layout-property animations kept**: `DaysView` `padding-bottom` and `IdeasDrawer` `max-height` animate while the drawer opens.
  They cost layout per frame; replacing them needs a redesign of how the drawer reserves space. Not touched without a device to judge.
- **Scrollbar gutter (Windows/Linux classic scrollbars)**: pages that start/stop being scrollable could shift centered content by the
  scrollbar width. Could not reproduce here (macOS overlay scrollbars), so `scrollbar-gutter: stable` was NOT added blindly.
- **Web-font swap**: fonts use `font-display: swap`. Delaying the font files by 1.2s produced no measurable shift, so no change.
- **Settings > Trips & colors on desktop** shows a lone swatch with a big empty area above the hint when there are no saved colors;
  that component (`TripColorSwatches.vue`) has uncommitted edits of yours, so I left it alone.
- **Settings sidebar** shows "Profile / Profile" when no name is set (fallback duplicates the label); the "Settings" heading sits close under the card.
- **Conclude trip header** wraps to two lines at 375px next to the BETA badge, so that header is taller than on other screens.
- Desktop coverflow side covers clip their text behind the centre cover (looks intentional).

- **Entering edit mode on phones moves the to-do section down ~24px**: edit mode shows the empty parts of the day as drop zones, so the
  list is taller. That is the point of the zones; reserving the space in view mode would leave visible gaps. Not changed.
- **Pre-existing failing test**: `gestures.spec.ts:102` (swipe sideways between Days and Stamps, pixel-7) fails, also with both of my
  changes reverted, so it is not caused by them. Cause not investigated (the working tree has other uncommitted changes).
- Not reproduced / not judged: on phone, adding a to-do reported a layout shift for the to-do form going from y629 to 0 (element
  detached or hidden at that moment, probably the keyboard/focus handling). Needs a real device.

## Interaction pass (done): stamping, to-dos, activity sheet, trip sheet, edit mode + ideas drawer, on phone and desktop
Stamping, opening/closing the activity and trip sheets and the ideas drawer showed no layout shift and no console errors.

## Not covered
Real iOS Safari / Android devices, keyboard-open states, drag gestures (dragging activities and ideas).
