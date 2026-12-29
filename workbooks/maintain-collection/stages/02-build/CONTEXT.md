# Stage 02: build

## Input
The place; the closest existing piece as the pattern.

## Process
1. `<Name>.vue`: `<script setup lang="ts">`, two lines of comment that say what it is; typed props with `withDefaults`, every optional one
   `x?: T | undefined`, booleans false by default; typed emits; named slots. Root class `ui-<name>`, parts `ui-<name>__part`, variants `data-variant`, sizes `data-size`.
   The native element first. Attributes land on the native control (`inheritAttrs: false` where something lies around it). About 200 lines; a longer file is
   split by job.
2. `<style scoped>` reads tokens and nothing else, picked by purpose. A state changes colour, never size, weight or place of the control
   or of what stands beside it; held down, `ui/base.css` shades it (D204), and the label in it may go 1 px down, times `--ui-moves` (`Button`). What appears or goes uses a class of
   `ui/motion.css`, what a person does a hundred times a day does not move, and `prefers-reduced-motion` needs no line of its own: `--ui-motion` does it.
   Dropped without a word: a scoped rule that ends in `:is()` or `:where()` under a part of another component (`[dir="rtl"] :is(.a, .b)`; write both
   out), a second `@property` of the same name (it holds for the whole document, so it belongs to one file), and in Chromium an `overflow-clip-margin` with one axis clipped alone or with a `calc()` for its length.
   What can only be pressed is left out in `@media print`, what is cut or scrolls on the screen is whole there; the rule has to be as strong as the
   one that lays the part out. Look at it: `page.pdf()` of `launchBrowser` in `scripts/demo-browser.ts`.
3. Solved once already, never again in a piece: `ui/place.ts` puts what floats beside its trigger, `ui/modal.ts` holds what covers the page, `ui/focus.ts` keeps focus,
   `ui/listbox.ts` the keys of a list, `ui/fit.ts` folds what has no room, `ui/drag.ts` moves things, `ui/undo.ts` and `ui/changed.ts` what follows a change, `ui/submit.ts` a call with
   its busy state and error, `ui/format.ts` dates and money, `ui/now.ts` the clock. Label, hint and error come from `Field`.
4. A block over live data imports only from `@/api/runtime` and `@/api/vue`; descriptors come as props, and one that is kept in a ref stands in a `shallowRef`; loading is
   `!error && loading`. One whose rows the page has anyway takes them as plain props and has no livewire in it (`Activity`, `Composer`).
5. Logic that branches goes into a `.ts` beside it with a test. What a person meets through events (focus after an action, keys, what is emitted, what is
   remembered) goes into `<Name>.mounted.test.ts` on `scripts/test/mount.ts`. For what comes in its own time a test waits with `until()` from there, and it lets the server answer itself: a wait
   of so many ms holds here and fails on a slow machine.
6. A look changes where things stand by a token that names a form (`--ui-card-box`, `--ui-header-place`), which the piece reads with `@container style()`:
   its default draws what was there, and no piece knows the name of a look. Where the markup differs, the page recipe takes a prop (`arrange` of
   `WatchDashboard`), and `demo/src/looks.ts` and the table in `patterns/choosing-a-look.md` say which look sets it.
7. Texts are `ui.*` keys in `ui/messages.ts`, the German ones say `du`; icons come from `icons.ts`, `data-action` passes through to the control that changes something. The code compiles under
   `noUnusedLocals` and `erasableSyntaxOnly`: projects have them.

## Output
```
files: <path: lines>   tests: <file: n>   tokens added: <names|none>
```

## Completion
Proceed to `03-card-demo`.
