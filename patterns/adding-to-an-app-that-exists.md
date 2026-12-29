---
name: Adding pieces to an app that exists
tier: pattern
line: One piece on one page of an app with its own styles, without setting a whole project up
intent: [existing app, add to a project, plain vite project, only one component, own styles, migrate, step by step, main.ts, alias]
uses: [FileUpload, Table, Button]
livewire: false
status: ready
---

# Adding pieces to an app that exists

For an app that keeps its frame and its styles and needs a file upload, a table, a dialog. Making the whole app one of the
eight looks is another task: `node copy.mjs start <look>`, which lays its files beside yours to merge. An app that already has older
copies in `src/ui/` brings those up to date first: [Updating older copies](updating-older-copies.md).

```sh
node copy.mjs look neutral                 # or the look nearest to the app: looks.md
node copy.mjs pieces-base FileUpload       # the base styles for the pieces alone, and what the page needs
node copy.mjs mock-server                  # only for pieces with live data, and only without a server
```

Each prints the packages to install. Three places in the app then have to know about it: the alias, the build and the entry file.
Live data and a whole page need a little more, below.

## The alias

`@` stands for `src/`, in `vite.config.ts` and in the `compilerOptions` of the `tsconfig` that covers `src/` (`tsconfig.app.json` in Vite's template):

```ts
// vite.config.ts
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
```

```json
"paths": { "@/*": ["./src/*"] }
```

## The build

Every colour of the pieces is a `light-dark()`. For browsers that do not know it a build writes a stand-in that is settled once, on
`<html>`: a part with a theme of its own, a toast or a band, then has dark words on a dark ground, and only in the built page.
The first browsers that know it, and the popover every panel is, in `vite.config.ts`:

```js
build: { cssTarget: ['chrome123', 'edge123', 'firefox125', 'safari17.5', 'ios17.5'] },
```

## The entry file

`src/main.ts` loads the styles of the pieces beside the app's own, then the texts the pieces say. Those come through vue-i18n, also in
an app of one language that has not used it: install it and mount it as here. `pieces-base.css` is what the second command above wrote.

```ts
import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import './ui/tokens.css'
import './ui/pieces-base.css'
import './ui/motion.css'
import './ui/fonts/neutral.css'
import './ui/presets/neutral.css'
import './style.css'
import { messages } from './ui/messages'
import App from './App.vue'

createApp(App).use(createI18n({ legacy: false, locale: 'en', messages })).mount('#app')
```

An app with vue-i18n merges `messages` into its own instead: everything of the pieces stands under `ui.*`. An app with
Vue Router needs nothing for it; without one, leave `to` off a `Button`.

## Live data

For a piece that shows it ("Data: live" on its page), and for a page that reads or calls itself, as with `useLiveForm` around a `DetailForm`:
`.use(livePlugin(pair))` before `mount`, with `import { livePlugin } from './api/vue'`. Without it such a piece throws "no pair provided". What only
imports a type from `@/api/` needs the files, not the plugin.

- Without a server: `import { pair } from './api/pair'`, which `mock-server` wrote. The rows stand in `src/mock/data.ts`; its `files` table,
  `uploadFile` and `deleteFile` are what a `FileUpload` asks for.
- With a govengers/livewire server: the pair the app has already, or `const pair = shallowRef(createLivePair({ ... }))`, `createLivePair` from the
  generated `./api/runtime` (the plugin takes a ref, for a sign-in replaces what is in it); with a sign-in it is `session.pair` ([Login and session](login-and-session.md)). `pair.ts` belongs to the mock and is not among the generated files.

## A whole page

A recipe expects what the frame of a started project has once: `provideUndo()` from `./ui/undo` in the setup of `App.vue` (`ListPage` and `DetailPage`
throw without it), `<Toast />` and `<ShortcutSheet />` beside the `<RouterView />`, and Vue Router with the route its page names. `AppShell` is not needed.
The recipes have single letters as keys (C, E, J, K): ShortcutSheet lists them behind `?` and has the switch that turns them off, which WCAG 2.1.4 asks for.
The pieces that offer Undo (`restore` of a `FileUpload`) need the first two as well.

## The two styles side by side

`pieces-base.css` takes the place of `base.css`: the same rules for letters, headings, links and focus, but only inside elements
whose class begins with `ui-`. The app's own page stays as it was; inside a piece its rules for bare elements (`h2`, `p`, `code`)
lose where `base.css` says the same thing, and so do its capitals, its bold labels and its width of an `input`. Do not import both files.

What `base.css` leaves open the app's rules still reach: the colour of an `h1` stays the app's, and a `nav { padding: 1rem 2rem }`
moves the Tabs and the line under a list, for each is a `nav` too. Give such a rule a class of its own (`.top`) in the app.

A page header, a table and what sticks to an edge paint the ground of the page. Where that is not the look's white, name it in
`src/style.css`, or they stand there as white boxes: `:root { --ui-bg: #fbf7ef; --ui-table-ground: var(--ui-bg); }`. An app with
both themes writes both: `light-dark(#fbf7ef, #1c1a16)`.

Where a piece should look like the app and not like the look, change the tokens, in a file of your own after the preset:
`--ui-font-sans`, `--ui-radius-control`, `--ui-surface`, `--ui-ink` ([all of them](../ui/tokens.md)), and for the app's own colour
those that the page of the look names (`looks/neutral.md`): with `--ui-accent` alone the Buttons stay blue. Never the piece.

Both themes: the pieces follow the system, or `data-theme="light"` or `"dark"` on `<html>`. An app with one theme sets that
attribute once in its `index.html`.

## The page around the piece

A page around the piece says what it is for in the app's own words and keeps the piece at a width it can work with:
`max-width: 40rem` for a form or an upload, the full width for a table. Look at it at 1280 and 390 pixels, and in dark where
the app has it.
