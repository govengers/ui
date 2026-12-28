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
eight looks is another task: `node copy.mjs start <look>`, which lays its files beside yours to merge.

```sh
node copy.mjs look neutral                 # or the look nearest to the app: looks.md
node copy.mjs FileUpload                   # what the page needs
node copy.mjs mock-server                  # only for pieces with live data, and only without a server
```

Each prints the packages to install. Four places in the app then have to know about it.

## The alias

`@` stands for `src/`, in `vite.config.ts` and in the `tsconfig` that covers `src/`:

```js
resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },   // vite.config.ts
"paths": { "@/*": ["./src/*"] }                                                  // tsconfig.app.json, compilerOptions
```

## The entry file

`src/main.ts` loads the styles of the pieces first, the app's own after them, then the texts the pieces say.

```ts
import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import './ui/tokens.css'
import './ui/base.css'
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

Only for a piece that shows it ("Data: live" on its page): `.use(livePlugin(pair))` with
`import { livePlugin } from './api/vue'` and `import { pair } from './api/pair'`. The rows stand in `src/mock/data.ts`; its
`files` table, `uploadFile` and `deleteFile` are what a `FileUpload` asks for.

## The app's own stylesheet

`base.css` gives the page the look's background, letters and figures. Because `style.css`
comes after it, the app wins wherever it says something itself; what it left to the browser now comes from the look. So
the app says these where it does not yet:

```css
body { background: var(--app-background); color: var(--app-text); font-family: var(--app-font); font-size: 1rem; }
```

It also takes the margins from headings and paragraphs and makes `img` and `svg` blocks. A page that relied on the browser there
gets it back for its own part, `.intro p { margin-block: 1em }`, never for all elements: the pieces count on it. Take a picture of
the page before and after.

Where a piece should look like the app and not like the look, change the tokens, in a file of your own after the preset:
`--ui-accent` and `--ui-on-accent`, `--ui-font-sans`, `--ui-radius-control`, `--ui-surface`, `--ui-ink`
([all of them](../ui/tokens.md)). Never the piece.

Both themes: the pieces follow the system and `data-theme="light"` or `"dark"` on `<html>`. An app with one theme sets
that attribute once in its `index.html`.

## The page around the piece

A page around the piece says what it is for in the app's own words and keeps the piece at a width it can work with:
`max-width: 40rem` for a form or an upload, the full width for a table. Look at it at 1280 and 390 pixels, and in dark where
the app has it.
