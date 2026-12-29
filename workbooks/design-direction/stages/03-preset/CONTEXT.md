# Stage 03: preset

## Input
The chosen direction; `ui/tokens.md` (what each token is for, what a preset must set); `ui/presets/*.css`.

## Process
1. Pick the closest of the eight looks (`patterns/choosing-a-look.md`, https://govengers.github.io/ui/looks); of two that fit alike the
   human takes one: `copy look <name>` brings its preset and letters and says what changes in
   `src/main.ts` (letters and preset) and `src/App.vue` (`layout`): do both. If the direction fits it unchanged, go to step 3.
2. Else copy it to `src/ui/presets/<name>.css` in the project and override tokens only:
   surfaces, ink, accent and its soft pair, radius, shadows, fonts. A look that no token can express is a request for a
   token in this repository (`maintain-collection`), not a component fork.
   A shipped look brings its faces: `ui/fonts/<look>.css` and the directories it names. A face of the
   project's own is a file like it, `src/ui/fonts/<name>.css`, and the first name in the preset's font
   token. Its rules (`patterns/choosing-a-look.md`, Fonts, says how each was found):
   - `font-display: swap`, so text shows at once (MDN, `font-display`); only the text face is worth a
     `<link rel="preload" as="font" type="font/woff2" crossorigin>`.
   - A family in two files: the Latin one last, or every page loads both.
   - A local fallback face with `size-adjust` and the ascent and descent overrides, one rule for
     regular and one for the local Bold, so that the text does not move when the file arrives.
   - Digits of one width: `base.css` asks for `tabular-nums lining-nums`, which does nothing when the
     font has none (MDN, `font-variant-numeric`). Put 1111 above 8888 and look.
   - "ąćęłńśźż čďěňřšťž" on the page: accents beside their letters mean the Latin file holds
     combining marks without places for them; cut them out of the file.
   - Look in a browser profile without the font installed: an installed copy hides a missing or
     misnamed rule (MDN, `font-family`). Keep the licence beside the files.
   Every preset sets its own raised ground, states and chart colours (`required` in
   `scripts/contrast-core.ts`): left out, they are neutral's and the look has two palettes.
3. `src/main.ts` imports the letters and, after them, the preset in place of the old ones, `AppShell` has the `layout` of the look. Then `bun run contrast`: it measures the look that file loads. Fix every
   failing pair in both themes before going on.
4. Look at the running project, light and dark, at 1280 and 390 px: the frame, and a page with a Button, an Input and a Table. There is none yet: `copy Table`
   and a page of that kind, which goes again afterwards.

## Output
```
preset: <name> (shipped | copied from <base>), file <path>
overrides: <n> tokens
contrast: <n>/<n> pairs
```

## Completion
Proceed to `04-contract`.
