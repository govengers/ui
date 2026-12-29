# TODO

Defects and ideas seen on the way, one line each with a date. Fixed items are removed.

- 16.11.2026 demo runtime: vendored from livewire main e8a0e0b (D73, D83); re-copy from the next livewire tag.
- 18.11.2026 screenshots: the Dashboard and JobProgress demos render live text that differs between two renders a minute apart, so a pixel compare flags them without a change.
- 18.11.2026 AgentDock: what a screen reader hears from the dock (`role="log"` silenced, one hidden polite region, D109) is checked in the DOM only; not verified with VoiceOver or NVDA.
- 18.11.2026 `templates/project/router.ts`: a reload lands where the history entry was when it was last left (vue-router 5.4.0), not where the reader is (4.5.1).
- 18.11.2026 contrast: disabled field text (`--ui-disabled-ink` on `--ui-sunk`) is 2.3 to 3.0:1 in the light looks and 4.6 or more in the dark ones, outside SC 1.4.3 and still hard to read.
- 19.11.2026 Button (owner): Chromium on Android paints its own tap highlight over a pressed Button. Measured on the top bar's ghost Button: with D104's pressed colour under it 3.42 to 4.80:1, with no pressed colour 3.29 to 5.71:1 (the highlight over the chrome). `-webkit-tap-highlight-color: transparent` on Button would leave the pressed colour as the one feedback.
- 19.11.2026 screenshots (owner): 53 of the 124 committed pictures differ from a fresh render of the same tree on the same machine (10 by at most 2 of 255, about 12 in small boxes of live text, 24 across the frame by up to 241 of 255, 7 with another height); `Icon.light.png` is from 02.11.2026 and shows the demonstrator's top bar across the page and 57 of the 71 icons. It predates the pass: a render that equals the base keeps its committed file, and `screenshots.ts --check` tests presence only. A before and after compares two fresh renders, never a committed file; one commit with a full fresh render would end it.
- 23.12.2026 screenshots: Chart, Sparkline, StatusTile, Dashboard, FeedbackCapture and AgentDock were rendered in a Linux container (other fonts, no bold), because the local browser hung on text; render them again on a Mac.
- 23.12.2026 Table: in WebKit a table whose rows have slid once loses scroll anchoring for changes above the screen (one row, 46 px; D118).
- 23.12.2026 Combobox: not tried with a screen reader, a real IME or an on-screen keyboard.
- 23.12.2026 AgentCursor (owner): a drive `fill` never pauses (D27), so a field that saves on change is written without a confirmation.
- 23.12.2026 CI, tests: pinned to Bun 1.4.4. Under Bun 1.5.0 (18.12.2026) 22 mounted tests fail on main and 26 with this change, mostly those on fake timers (Toast, CommandPalette, JobProgress); cause not found, plain fake intervals and nested timeouts behave the same. Find it, then lift the pin.
