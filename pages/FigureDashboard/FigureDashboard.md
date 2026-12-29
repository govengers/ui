---
name: FigureDashboard
tier: page
group: Pages
line: Start page around one leading figure, without boxes
intent: [headline figure, single metric, revenue page, dashboard, financial overview, annual figures, year by month, comparison with the year before, account book, receivables, start page without cards]
uses: [Page, PageHeader, Badge, BarList, Button, Card, Chart, EmptyState, Skeleton, Table, dates, due, failure, focus, format, now, rows, agent]
livewire: true
status: ready
laws: [von-restorff-effect, law-of-proximity]
---

# FigureDashboard

A start page built around one number. The headline of the last twelve whole months stands over its line, with the
year before as a thin grey one. The month that runs is told beside it. Below, two columns between rules: who still
owes money, longest late first, and which customers the figure came from. Every figure leads to the orders it was
added up from, and every column adds up to its last line. No boxes. For people who add up themselves the same year
stands there as an account: a line for each month, and the headline is its sum. The sentence beside the headline says how
it stands against the year before, and which months fell below it: the ones somebody asks about.

## When to use it

- One number matters most and the rest of the page explains it: revenue, donations, hours billed.
- People ask "how did we do, and what is still to come in?".
- A project has one start page.

## Use something else when

- What waits today matters more than the year: [Dashboard](../Dashboard/Dashboard.md).
- Work that is done right there leads, not a figure: [MosaicDashboard](../MosaicDashboard/MosaicDashboard.md).
- People come to act on what is late or stopped: [WatchDashboard](../WatchDashboard/WatchDashboard.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `FigureDashboard.vue`, `Waiting.vue`, `messages.ts` | to use it: skim; to change it: read | the figure, its line and the ranking; the orders that wait; the words |
| `YearAccount.vue` | with `arrange="account"`: read | the columns of the account and its sum |
| the cards of `Chart`, `BarList`, `Card`, `PageHeader` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `FigureDashboard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | What |
|------|------|---------|------|
| `arrange` | `line \| account` | `line` | `line`: the figure over its line, the two columns below. `account`: a line for each month with its orders, the year before and the change, the figure as their sum in cents, and the columns beside it like the other page of an open book. For books, fees and budgets, as in the look ledger; for a glance the line says it faster |

## What it reads

| Piece | Read | Leads to |
|-------|------|----------|
| Count of orders, headline, sentence, line or account, a month that is read | `useLive(live.revenueYear)`: `{ from, to, orders, total, before, months, running }`; a month is `{ from, to, orders, revenue, before }` | `/orders?status=paid,shipped&t=<from>..<to>` |
| The month that runs | `running` of the same read | the same list in its own days |
| Waiting for payment | `useLiveList(live.orders, { filter: status eq open, sort: ['dueAt'], limit: 6, mode: 'cursor' })` | `/orders/:id` |
| its sums | `useLive(live.ordersWaiting)`: `{ orders, total, late, lateTotal, at }` | `/orders?tab=open`; how many are late to these alone: `&dueAt=..<at>`, due when they were counted, a filter your list needs |
| Largest customers | `useLive(live.revenueByCustomer, { limit: 6 })`: `{ from, to, total, customers, largest }` | the same list for one customer: `&customerId=<id>` |

`before` is `null` where nobody knows: the sentence and the grey line are then left out.

## States

| State | Shown |
|-------|-------|
| loading | bars as high as the headline, the line and the rows that come: nothing moves when they do |
| failure | in the place of the block, each with its own Retry; the others stay. Without the sums the orders that wait stay. When nothing came at all, one notice for the page |
| stale | a Badge in the header, the figures stay |
| nothing yet | "No revenue yet" with the way to the orders instead of a nought; no column that says the same, but the orders that wait for their payment as soon as there is one, or that they could not be read |
| the first month | "€300 in January so far" leads; the line, the comparison and the largest customers begin when the month is over |
| rows, but not what they come to | the last line has the Retry; a sum from before the failure is not shown |
| rows that could not be read again | they stay, the last line says that they may be from before and has the Retry; what they leave of the sum is not worked out then |
| all paid | "No order waits for its payment" |
| one | no sum under a single row |
| nothing to compare | the sentence names the strongest month; in the account no column for the year before, and none for the change |
| many | six rows, "2 more are late" and "8 more orders" with their amounts, the sum of all |

## Agent

`data-page="home.dashboard"`; `actions.ts` is empty, the page only reads. Its links carry the filters, so an agent
that follows one stands before the same rows as a person.

## When copying

1. `node copy.mjs FigureDashboard` writes it to `src/pages/FigureDashboard/`; it takes the place of `src/pages/Home/`, which can go.
2. Serve `revenueYear`, `revenueByCustomer` and `ordersWaiting` as reads of your own (types in `demo/src/fake/data.ts`): the
   first two over the same twelve months.
3. In `behind()` name the list and the filters that hold exactly the rows a figure counts. Then compare: the sum at the foot of
   that list has to be the figure.
4. Route: `/` in `src/router.ts` leads here and keeps `name: 'home'`, by which the frame finds it: `{ path: '/', name: 'home', component: () =>
   import('./pages/FigureDashboard/FigureDashboard.vue'), meta: { page: 'home.dashboard', title: 'Overview',
   intent: 'See what waits for somebody' } }`.

## Layout

The columns stand side by side from 24rem each. With `arrange="account"` the account takes the wider half where both have
room and the whole width where not. On a phone the figure leads over the months, each with its revenue and small in front of it the change against the year before; the
sum stands under the last of them, not above the navigation, where it seemed to be the sum of the months one sees.

## Gotchas

- A paid order counts in the month it was placed, not in the one the money came: the subtitle says "placed". For the other way
  change the read and the filter in `behind()` together.
- The server adds up (D117). The one thing worked out here is what the listed orders leave of the sum, from two reads that
  may be a moment apart: that line is only shown when something is left.
- The year ends with the last whole month. A month that has just begun would look like a fall in the line, so it is told
  in words, beside what the whole month came to a year ago.
- A month holds the orders placed in it, once they are paid: a payment in January for an order of December makes December
  larger. The line under the title says "placed"; if yours counts by the day of payment, change the read, `behind()` and that word.
- All amounts are net, and the page says so. What a customer has to pay stands on the order.
- The headline is in whole euros, the columns and "Values as a table" have cents: people add columns up. As the sum of the account it has its cents
  too, and they are small.
