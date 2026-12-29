---
name: MosaicDashboard
tier: page
group: Pages
line: Start page of unlike tiles, each one sentence and what it speaks of, with the work of the day in the large one
intent: [bento grid, operations overview, dashboard, mosaic, tiles of different sizes, overview, start page, to do today, morning, one job at a time, packing list, warehouse, workshop screen]
uses: [Page, Avatar, AvatarGroup, Badge, Banner, BarList, BrandPanel, Button, Card, EmptyState, ItemList, RangePicker, Skeleton, Sparkline, address, agent, dates, due, failure, focus, format, now, rows, steady, undo]
livewire: true
status: ready
laws: [von-restorff-effect, law-of-common-region, goal-gradient-effect]
---

# MosaicDashboard

A start page that speaks: every tile is one sentence, what is so in the ink and what to know about it muted, and
under it what the sentence speaks of. The large one, in the chrome colours, holds the work of the day and lets
it be done there: orders to ship, each with its Button, a primary one on the order that has waited longest. Beside it the month so far and who is new, below it the
money that is still to come in and the largest customers.

## When to use it

- The day begins with something to do, and unlike things are to be known beside it.
- A project has one start page.

## Use something else when

- Several figures of equal weight: [Dashboard](../Dashboard/Dashboard.md).
- One number matters most: [FigureDashboard](../FigureDashboard/FigureDashboard.md).
- Things that are late, stopped or waiting for somebody: [WatchDashboard](../WatchDashboard/WatchDashboard.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `MosaicDashboard.vue`, `messages.ts`, `actions.ts` | to use it: read | the reads, the grid, the sentences |
| `Tile.vue`, `Says.vue` | to add a tile: read | the frame of a tile and its sentence |
| `shipments.ts` | to give the lead another job: read | its sentence, its rows and the act, for all its forms |
| `ToShip.vue` or, with `pictures`, `ToShipPlaces.vue` or, with `arrange="next"`, `ToShipNext.vue`; `MonthSoFar.vue`, `Arrivals.vue`, `Waiting.vue`, `Largest.vue`; `PlaceContents.vue`, what goes into one parcel | the one you replace or change: read | one tile each, about 50 lines |
| the cards of `ItemList`, `BarList`, `Sparkline`, `AvatarGroup`, `undo` | when their props show up here | what the composed pieces do |

Do not load:

| Skip | Why |
|------|-----|
| `MosaicDashboard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | What |
|------|------|---------|------|
| `arrange` | `rows \| next` | `rows` | `next`: the lead holds one job, not a list of them: who gets it in very large letters, what goes into the parcel, one Button as high as two rows, and the names of the others, of which each can be taken first. For people who stand at a bench, as in the look signal; whoever picks from many keeps `rows` |
| `pictures` | `boolean` | `false` | the lead is no block: its sentence stands on the page and under it the three that have waited longest, each with the picture of the place and its Button. For a product whose people know their customers by sight, as in the look orchard; without a picture for most of them leave it |

## The tiles

| Tile | Place | Says | Leads to |
|------|-------|------|----------|
| `ToShip` | large, the `h1` of the page | "3 orders to ship. The first was paid 2 days ago.", up to five rows, the longest waiting first, each with "Mark as shipped" | the paid orders, without those of a customer on hold |
| `ToShipNext`, with `arrange="next"` | the whole width, the `h1` of the page | "3 orders to ship", then one order: its customer and the address, since when it is paid, what it holds, "Mark as shipped", and "Then" with the next ones, each with its number | that order, the paid orders. The one that was taken first stands in the address (`?job=<id>`), so it still lies there after a look at its page |
| `MonthSoFar` | small | "25 orders so far in January. December had 20 by this day.", the twelve months before as bars | the orders of this month |
| `Arrivals` | small | "5 new customers in January.", their faces; with `pictures` the newest three by name, with their places | the customers of this month |
| `Waiting` | wide | "€7,091.05 net to come in. €3,644.55 of it is late.", up to five rows, seven with `arrange="next"`, the longest late first | the open orders, and what is late to these alone (`dueAt=..<at>`, due when they were counted) |
| `Largest` | wide | "The 7 largest customers paid €163,113 net so far.", a `BarList` | each customer; "All customers by revenue" under them, where the list is a table |

A tile of your own: the read in `MosaicDashboard.vue`, a component that turns it into a `Sentence` and puts it into
`<Tile :sentence="sentence">` with what it speaks of in the slot. `small` for one without a list. Which tile stands
where is the grid's business (`mosaic__lead`, `mosaic__wide`), never the tile's.

## States

- Loading: two lines for each sentence and the shape of what comes under it.
- Failed: one Banner with one Retry for all reads. A tile then names what it is about, "Orders waiting for payment", and says
  "This could not be loaded", never "Nothing to come in". Rows that were there stay, and when only their sum is missing the sentence says that. When nothing came at all the page says it once, without tiles.
- Nothing to ship: the large tile says so beside the drawing of the look, the reward for the last parcel.
- Empty: a sentence of its own each. Before the first order of all there is only the lead, "No orders yet", with the way to
  the customers, and beside it who is new, if anybody is: five tiles would say the same absence five times.
- More than five rows, or three pictures: "All 16" leads to all of them.
- With `pictures`: under each name stands what goes into the parcel, two articles at most, or that it could not be loaded, with a Retry; a place without a picture, or whose picture does not come, has its initials, the last order has the whole width, and with nothing to ship the block with
  the drawing of the look takes the place.
- With `arrange="next"`: the packing list has its height before it is there, and it is there in full, however long: what one does not
  see is not packed. An order is marked shipped only where one could read it: while the list comes the Button waits, when it did not come
  the Button says "Retry". Without a street it leads to the form where one writes it down. The order one has in front stays there until it is shipped here or another one is taken: neither one that
  comes back to the front of the list takes its place, nor the next one when a colleague has shipped it or the customer was put on hold. Then it says so, and "Next order" leads on
  ("Put it aside" when there is none).
- Stale: a Badge above the tiles.

## Layout

The page's own width decides: four columns from 56rem, the lead three wide and two high; under that two, with the
small tiles side by side; under 40rem one, and a small tile has the rest beside its sentence from 26rem on. Exactly
one lead: two would cancel each other out. With `arrange="next"` it has a row of its own, the Button at its end, and
where the lead has under 40rem the Button has the whole width.

## Motion

"Mark as shipped" takes the row or the card out, the others close up, and the sentence counts along; the toast offers Undo, and Ctrl or
Cmd and Z does the same. With `arrange="next"` the next job comes from the end and the Button stays where it is, with the
focus on it: three articles always have their room, and until it is known what goes into the next parcel the tile is as high as with the one
before, so where a list is longer the Button moves once. Each job has a Button of its own: a press that began on one, the second half of a double click, a held Enter, or a press within
half a second after it came is not for the next one ([steady](../../ui/steady.md)); the same with rows and with
`pictures`. Bars go from their old value to the new one. What others do comes without any of it.

## Agent

`data-page="home.dashboard"`. The Buttons carry `data-action="shipOrders"` and the number of the order in their name;
the registered action takes several ids at once.

## When copying

1. `node copy.mjs MosaicDashboard` writes it to `src/pages/MosaicDashboard/`; it takes the place of `src/pages/Home/`, which can go.
2. Write the sentences for the product, whole ones with the number in them, and put the work of its day into the lead.
3. The application's root calls `provideUndo()` once ([undo](../../ui/undo.md)). `calls.undo` is the demo's: name the call that
   takes a shipment back, or leave `undo` out and use [submit](../../ui/submit.md).
4. Route: `/` in `src/router.ts` leads here and keeps `name: 'home'`, by which the frame finds it: `{ path: '/', name: 'home', component: () =>
   import('./pages/MosaicDashboard/MosaicDashboard.vue'), meta: { page: 'home.dashboard', title: 'Overview',
   intent: 'See what waits for somebody' } }`.

## Gotchas

- There is no `PageHeader`: the sentence of the lead is the `h1`, and the name of the page stands in the navigation already.
- Every number leads to a list with the same filter, so both count the same rows: `createdAt=thisMonth` in the address, a
  filter of the list by that name, is what `rangeToConditions` says here. Change one, change both.
- `ordersPerMonth` and `ordersWaiting` are reads the server aggregates (D117); a page of five rows must not be added up. `Largest`
  adds up what it shows and says so: "the 7 largest".
- `ToShipNext` reads the order itself (`useLive(live['orders.item'], ...)`), for the list has no lines, and the customer, for
  the town. A product without such a list writes there what has to be known to do the job.
- Orders are added up net, and the sentence says so. What stands at an order to ship is what the customer paid, with VAT, as on its papers.
- `Arrivals` reads up to 50 customers for its faces; past that the panel is called "The newest 50".
- The rounded amounts in `Largest` are rounded before they are added, or the sum would be a euro off what one can add up.
