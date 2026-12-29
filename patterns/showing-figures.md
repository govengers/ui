---
name: Showing figures
tier: pattern
line: Which figure answers which question, and where its numbers come from
intent: [kpi, which chart, pie chart, report page, figures on a page, statistics page, chart or table, trend, percentage, dashboard, profit and loss, budget, comparison]
uses: [Figure, StatusTile, Sparkline, Chart, BarList, ShareBar, ProgressRing, Meter, Distribution, CellGrid, Table, JobProgress, Dashboard, Card]
livewire: true
status: ready
---

# Showing figures

First name the question the figure answers, then take the piece. Most pages need fewer charts and
more plain numbers.

## Which piece

| The reader asks | Show |
|-----------------|------|
| how much is it, and what was it | `Figure`; on a card that leads to its list `StatusTile`. `compare` says the difference in words |
| up or down lately | a `Sparkline` in the tile, or `size="sm"` in a column of a `Table` with one `range` for all rows |
| how did it develop | `Chart type="line"`; `area` for the one that leads the page, `step` for what holds until it changes |
| how many in each period | `Chart type="bar"`, `whole` for counts |
| did it fall below zero | `Chart`: 0 is a line of its own, and what is below hangs from it; `below: 'danger'` in its series when that is a shortage |
| better than last year, than the plan | the same `Chart` with a series that has `compare: 'line'` |
| what would this change do | `compare: 'outline'` for how it stands now; for one amount and its limit `Meter` with `preview` |
| which are the largest | `BarList` for five to ten of them; a `Table` sorted by the figure when the rows matter |
| how much for each of them, and together | a `Table` in groups, with sums in their heads and at the foot |
| what is it made of | `ShareBar` for one moment, stacked bars over periods; never a pie |
| how much of it is done | `ProgressRing`, `size="sm"` in a table; a running task is a `JobProgress` |
| is it within the limit | `Meter` |
| how long does it usually take | `Distribution`, not an average |
| which of many are not as they should be, or where is it | `CellGrid`: one cell each, up to 500 |

Two measures with different units are two charts below each other, never two axes on one.

## How much on one page

- One number leads, in one place: a `Chart size="figure"`, a `StatusTile size="lg"` or a `Figure size="lg"`.
- Every number has something to judge it by: what it was, a target, a limit, or a sentence. A number alone is a
  question.
- A page with one question may have the answer as its title: "Ships on 28 Jan, 7 days late", "Four things wait for you". The
  navigation has the name of the area, the title in the browser's tab keeps it.
- Colour points. One series has the look's own colour, what it is compared with is grey, and a state has a
  word beside its tone. Ten coloured tiles point at nothing.
- A figure people act on leads to the rows behind it, with the filter that counts the same ones.

## Where the numbers come from

The server aggregates and serves the result as its own live read, one row per period (the
Dashboard's `sales`, in weeks). The browser never adds up the rows of a list: it holds one page of them,
and the figure is wrong, without a sign of it, from the first row beyond (D117). Adding up the
periods of an aggregated read is fine: they are all there. The read says a period without events as 0
and a period without data as `null`.

The same holds for a share: the six largest are not the whole. `BarList` shows shares only when the
page passes the `total` the server counted.

A month that still runs is held against as many days of the one before, "December had 20 by this day"
(`MosaicDashboard`), or it is always worse. Where its last days are not counted yet, as with paid revenue, it stands
in words beside the whole month and not in the line, where it would look like a fall (`FigureDashboard`).

## Review questions

- Is a value that is not known said as such, and never a 0, an empty chart or a dash?
- Is a period without data a gap, and one without events a 0?
- Does a loss go below the line?
- Does the title name the measure and the period, "Orders per day, last 30 days"?
- Is each number compared with something, and does the sentence say with what?
- Does every colour stand beside a name, at the line, in the reading or in the table?
- Does a colour stay with its thing when a filter hides a series, and does a status use the status
  colours (D115)?
- Is the plot one tab stop, and are its numbers in a table too?
- Is there no control and no labelled child inside a `role="img"`? A screen reader never reaches it.
- Do shares add up to 100, and is each sum computed by the server?
