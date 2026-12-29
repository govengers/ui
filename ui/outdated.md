---
name: outdated
tier: primitive
group: Modules
line: Loads the new version when a tab that was open during a release asks for a page whose file is gone
intent: [new version, release, deployment, stale tab, dead link after deploy, chunk load error, failed to fetch dynamically imported module, lazy route]
uses: []
livewire: false
status: ready
laws: [jakobs-law]
---

# outdated

A release replaces the files of the one before. A tab that was open meanwhile still asks for the old
ones: a page it has not loaded yet does not come, the router gives up without a word, and the link
seems dead. `loadAnew(router)` loads that page as a whole instead, with the files there are now. A
single file, `ui/outdated.ts`.

## When to use it

- Every application with lazy routes, once, where its router is made. The templates of `start` have it.

## Use something else when

- To say that a new version is there, before anybody meets it: [UpdateHint](blocks/UpdateHint/UpdateHint.md).
- The news of a release: [WhatsNew](blocks/WhatsNew/WhatsNew.md) with [releases](releases.md).
- A lost connection, or a server that speaks a newer version: [ConnectionBanner](blocks/ConnectionBanner/ConnectionBanner.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `outdated.ts` | to change it | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `outdated.test.ts` | tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `loadAnew(router, go?)` | listens for the rest of the time. `go(to)` stands in for the full load of the address: for an application whose address does not say all, or for a page that something else loads |

```ts
const router = createRouter({ history: createWebHistory(), routes })
loadAnew(router)
```

## Gotchas

- It needs Vite, which tells of a lost file with `vite:preloadError`.
- The leave guards of the page have been asked by then, so nothing unsaved is lost that somebody wanted to keep.
- It helps with routes only. A dialog that is a lazy component has to say itself that it did not come.
- `index.html` must not be cached: let the server send `cache-control: no-cache` with it, or the full load
  brings the old names again.
