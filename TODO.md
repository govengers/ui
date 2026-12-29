# TODO

Defects and ideas seen on the way, one line each with a date. Fixed items are removed.

- 16.11.2026 demo runtime: vendored from livewire main e8a0e0b (D73, D83); re-copy from the next livewire tag.
- 18.11.2026 AgentDock: what a screen reader hears from the dock (`role="log"` silenced, one hidden polite region, D109) is checked in the DOM only; not verified with VoiceOver or NVDA.
- 18.11.2026 `templates/project/router.ts`: a reload lands where the history entry was when it was last left (vue-router 5.4.0), not where the reader is (4.5.1).
- 18.11.2026 contrast: disabled field text (`--ui-disabled-ink` on `--ui-sunk`) is 2.3 to 3.0:1 in the light looks and 4.6 or more in the dark ones, outside SC 1.4.3 and still hard to read.
- 19.11.2026 Button (owner): Chromium on Android paints its own tap highlight over a pressed Button. Measured on the top bar's ghost Button: with D104's pressed colour under it 3.42 to 4.80:1, with no pressed colour 3.29 to 5.71:1 (the highlight over the chrome). `-webkit-tap-highlight-color: transparent` on Button would leave the pressed colour as the one feedback.
- 23.12.2026 Table: in WebKit a table whose rows have slid once loses scroll anchoring for changes above the screen (one row, 46 px; D118).
- 23.12.2026 Combobox: not tried with a screen reader, a real IME or an on-screen keyboard.
- 23.12.2026 AgentCursor (owner): a drive `fill` never pauses (D27), so a field that saves on change is written without a confirmation.
- 23.12.2026 CI, tests: pinned to Bun 1.4.4. Under Bun 1.5.0 (18.12.2026) 22 mounted tests fail on main and 26 with this change, mostly those on fake timers (Toast, CommandPalette, JobProgress); cause not found, plain fake intervals and nested timeouts behave the same. Find it, then lift the pin.
- 29.12.2026 Toast: on a phone a message that stays covers the last controls of a page that has no bar at its foot, unless they say `data-toasts-above`. The host could give the page that much room at its end by itself; not tried with a shell that scrolls inside.
- 29.12.2026 submit, Field: what `useSubmit` finds on sending reaches a Field only where the page hands it `errors`; ten forms of the samples had forgotten one and said nothing when sent empty. A Field that took it by itself would end that; it needs a way for `clear()` to take it back.
- 29.12.2026 LoadGrid: a short thing with a sign on a full strip, or five days in under about 1100 px, still has no number on it, since neither neighbour has room to give (the list of the cell names it, and the card says so).
- 29.12.2026 Chart: at 320 px the last date and the one before it still stand under 5 px apart in some looks (orchard, slate); from 360 px on they never do.
