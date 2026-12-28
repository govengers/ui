# The site

One Vue application with a page per address; the sample applications (`../samples/`) and the demos in a
frame are documents of their own (`../main.ts`). Each part owns its folder and its routes:

| Folder | What |
|---|---|
| `frame/` | the bar, the foot, the menu on phones, the Appearance panel, titles and focus, the page for an unknown address |
| `home/`, `apps/`, `search/` | the start page, the list of applications, the search dialog |
| `pieces/` | the gallery and a page per piece |
| `guides/` | looks, tokens, patterns, the page for agents |
| `files/` | the texts a person copies; the published files are written by `scripts/site.ts` |

What a page can rely on:

- **A route** goes into `<part>/routes.ts`. `meta.title` is the document's title, a text or a function of the
  route. The first `h1` in `main` takes the focus after a change of page. The bar shows an area as soon as its
  address has a route; `useReach()` (`frame/reach.ts`) asks the same for any other link.
- **`appearance.ts`**: `look`, `theme`, `density`, `motion` as they are on the screen, `wanted` (pressed, still
  loading), `choose({ look })` for a press by a person, `appAddress(id)` for a link to an application as the
  site looks now. Setting `look` fades the whole document over; nothing else has to be animated.
- **The address** carries `look`, `theme` and `density`. The frame puts them on every link and keeps them out
  of the router: a page never reads or writes them, and must not use these names in its own query.
- **`virtual:catalog`**: every piece with name, address, group, line and search words (`catalog-types.ts`), and
  `madeWith`: the components each sample application imports, read from its code.
- **A new sample application** appears by itself on the start page, in `/apps` and in the search once it stands in
  `samples/index.ts`. What the site says about it stands in `apps/about.ts`: only what a person can read or do there.
- **`live.ts`**: the fake server for demos. A route that mounts a piece has `beforeEnter: needLive`, or calls it.
- **Keys** go through `ui/shortcuts.ts`; the list behind `?` and its switch stand in `frame/SiteFrame.vue`.
- **A frame** whose address changes gets a new `:key`: sent on, it adds a step to the Back button of the page.
- **`openSearch('side panel')`** (`search/open.ts`) opens the search with a text.
- **Room**: `main` brings the padding; bar, page and foot share `--site-edge` and stop at 90rem.
- `phone` (`screen.ts`) is true up to 48rem, where the pieces turn to their phone layout.
