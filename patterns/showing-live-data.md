---
name: Showing live data
tier: pattern
line: Loading, failed, empty and stale data, lists and running clocks
intent: [websocket, real-time, optimistic update, loader, live updates, subscription, stale data, presence, loading and error states, which loader]
uses: [SearchTable, ItemList, StatusTile, JobProgress, ConnectionBanner, Skeleton, Banner, EmptyState, Button, FileUpload, changed, failure]
livewire: true
status: ready
---

# Showing live data

Everything read through livewire is live: `useLive` for one record or view, `useLiveList` for a
list. The page never polls and never upserts its own writes; the push renders them.

## The four states, every time

| State | Show |
|-------|------|
| `!error && loading` | `Skeleton` in the shape of the content |
| `error`, nothing there yet | `EmptyState` with `kind="failed"`, `errorText(error, t)` and Retry. Branch by `'code' in error ? error.code : undefined`, because a lost connection has none, never on an HTTP status: `not_found` is `kind="not-found"`, `forbidden` is `kind="no-access"`, both without Retry |
| `error` over data that is there | `Banner` danger above it with the message and Retry. `useFailure` ([failure](../ui/failure.md)) keeps it while Retry runs: `error` is gone with the press |
| `data` empty | `EmptyState` with the next step (create, clear filters) |
| `stale` | the last data stays on screen under a quiet notice (`ui.stale`) |

A screen with several subscriptions exposes one failure and one retry, not one per block.

## Which loader

| Wait | Show |
|------|------|
| first load of a known shape | `Skeleton` in that shape, after `--ui-loading-delay`, so a fast answer flashes nothing |
| a call from a button | that Button's `loading` |
| countable work | `FileUpload` or `JobProgress`: indeterminate until the first report, never a made-up value |
| a refetch (filter, sort, page) | the old rows stay until the new ones arrive |

Past about 1 s show that work runs, past 10 s a percent-done indicator and a way to stop (NN/g,
"Response Times: The 3 Important Limits"). A change shows before the answer only if a refusal
reverts it and the user is told (the runtime's `optimistic` option; Board announces it, pages show
`move-error`). Anything irreversible (a payment, a deletion) keeps its Button `loading` and reports
success only after the answer; the runtime hides a removed row at once and returns it on an error.

## Lists

`useLiveList` holds filter, sort and page. A pushed row slides the others in `Table` by itself; what
else may move is in [Showing a change](showing-a-change.md). A history (chat, logs) reads
`useLiveList(target, { mode: 'cursor', limit: 30 })`: while `hasMore` is true, `loadMore()` puts the next page under the ones that are
there, and every page stays live. In `src/mock/data.ts` its table says `cursor: true`. Never mix REST pages with a live window.

New rows by others wait behind "2 new" while somebody is in the list (the pointer, a finger or the focus is there, or it is scrolled
down), or the row about to be pressed moves away. What the person made comes in at once. `ItemList`, `Activity` and
`NotificationInbox` do both. A list of your own takes `useHeld` (`ui/ItemList/useHeld.ts`), which asks `isOwn()`, and runs what the
person does in `own()` ([changed](../ui/changed.md)); `useSubmit` and `useUndo` have done so already.

## Clock-dependent values

An age or "stalled for 10 min" changes without any push. Take `const now = useNow()` from [now](../ui/now.md), which moves
with every full minute (`useNow('second')` for work somebody watches), and compute the text from `now` and the time in the row. What the server
decides by the clock it has to push. `retry()` is no refresh: it starts a read again that has failed.

## Identity

One `LivePair` per signed-in identity. Login, logout and switch end the pair before the request
that changes the cookie, then build the next one (livewire D66). The shell's
`ConnectionBanner` reads `useLiveStatus()` for the rest: it names the cause (no network, no answer, the
session, the version), since when, and what still works.
