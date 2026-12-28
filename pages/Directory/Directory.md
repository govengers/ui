---
name: Directory
tier: page
intent: [directory, card grid, gallery, customers as cards, people list, member list, project overview, contact cards]
uses: [Page, PageHeader, Avatar, Badge, Banner, Button, Card, EmptyState, Icon, Input, Pagination, Skeleton, Tabs, format]
livewire: true
status: ready
laws: [law-of-similarity, chunking]
---

# Directory

Records as cards instead of table rows, with status tabs, a search and pages: for things people
recognise by name or face (members, customers, projects).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Directory.vue`, `actions.ts`, `messages.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `Page`, `PageHeader`, `Avatar`, `Badge`, `Banner`, `Button`, `Card`, `EmptyState`, `Icon`, `Input`, `Pagination`, `Skeleton`, `Tabs`, `format` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Directory.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## When this one

People look for one record they know. Records compared by columns, sorted, filtered by several
fields or acted on in bulk are a `ListPage`.

## States

Loading: six card skeletons. Failure: a Banner with Retry instead of the grid. Empty: what to
change. While a changed filter loads, the cards before stay (`aria-busy`).

## Agent

`data-page="customers.directory"`; `actions.ts` is empty. The search field is `search`; each card is
one link whose name is all its text.

## When copying

1. `ui-copy Directory` lands it in `src/pages/Directory/`; rename the folder to the area.
2. Rewrite the descriptor line: `@/fake/api` becomes `@/api/api`.
3. Choose three facts per card at most: a name, a place, a state with one figure. Point `/customers/:id` at the project's route.

## Gotchas

- The search waits 200 ms after the last key.
- Page sizes are multiples of 12, so rows of 2, 3 or 4 cards end full.
