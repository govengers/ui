---
name: Showing figures
tier: pattern
line: Which figure answers which question, and where its numbers come from
intent: [kpi, which chart, pie chart, report page, figures on a page, statistics page, chart or table, trend, percentage]
uses: [StatusTile, Sparkline, Chart, BarList, Table, JobProgress, Dashboard, Card]
livewire: true
status: ready
---

# Showing figures

First name the question the figure answers, then take the piece. Most pages need fewer charts and
more plain numbers.

## Which piece

| The reader asks | Show |
|-----------------|------|
| how much is it now | `StatusTile`, with `delta` and `period` when there is something to compare with |
| how much, and up or down lately | `StatusTile` with a `Sparkline` in its slot |
| how did it develop | `Chart type="line"` |
| how many in each period | `Chart type="bar"`, `whole` for counts |
| which are the largest | `BarList` for five to seven of them; a `Table` sorted by the figure when the rows matter |
| how far is the running job | `JobProgress` |
| what is it made of | stacked bars over periods; for one moment a `Table` with a percent column; never a pie |

Two measures with different units are two charts below each other, never two axes on one.

## Where the numbers come from

The server aggregates and serves the result as its own live read, one row per period (the
Dashboard's `ordersPerDay`). The browser never adds up the rows of a list: it holds one page of them,
and the figure is wrong, without a sign of it, from the first row beyond (D117). Adding up the
periods of an aggregated read is fine: they are all there. The read says a period without events as 0
and a period without data as `null`.

## Review questions

- Does the axis start at 0? (`Chart` always does; a `Sparkline` does not unless `zero`.)
- Is a period without data a gap, and one without events a 0?
- Does the title name the measure and the period, "Orders per day, last 30 days"?
- Does every colour stand beside a name, in the legend, the tip or the table?
- Does a colour stay with its thing when a filter hides a series, and does a status use the status
  colours (D115)?
- Is the chart one tab stop, and are its numbers in a table too?
- Is there no control and no labelled child inside a `role="img"`? A screen reader never reaches it.
- Is each sum computed by the server?
