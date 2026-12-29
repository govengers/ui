---
name: JobProgress
tier: block
group: Messages
line: Work in the background: how far, how long still, its result; a tray for the top bar
intent: [progress bar, long running task, export progress, job progress, background job, import status, async result, cancel job, retry job, time remaining, job tray, activity indicator]
uses: [Badge, Banner, Button, Icon, Popover, ProgressBar, Skeleton, Toast, focus, format, modal, now, steady, submit]
livewire: true
status: ready
laws: [doherty-threshold, goal-gradient-effect, peak-end-rule, teslers-law, zeigarnik-effect]
---

# JobProgress

Work that goes on after the call (D29), one job of govengers/jobs: what it is, a bar, and one line under it with what it
is at, the percent and the time. From waiting to done it has the same height, and Cancel, "Run again" and "Open result"
take turns in one place. `inline` makes it a row whose parts stand under those of the next one. `JobTray` is for the bar at
the top of every page: how many run, all of them behind a press, and a Toast when one ends that is not on the screen.

## When to use it

- Work that outlasts a request: an export, an import, a calculation.
- `inline` for the rows of a list of jobs.
- `JobTray` once in the frame, so that one can leave the page and still hear of it.

## Use something else when

- A file on its way to the server: [FileUpload](../FileUpload/FileUpload.md).
- A save that takes a second: the `loading` of [Button](../../Button/Button.md).
- Steps a person goes through: [Stepper](../Stepper/Stepper.md).
- A share that is no job: [ProgressBar](../../ProgressBar/ProgressBar.md), [ProgressRing](../../ProgressRing/ProgressRing.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `job.ts`, `JobLike` | to use it | what it reads of a job |
| `JobTray.vue` | for the frame: skim | its props are those of JobProgress |
| `JobProgress.vue`, `useJob.ts`, `aloud.ts` | only to change it | what is said when; the reads, the calls, the end; the line for a screen reader |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `JobProgress.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<JobProgress :id="job.id" :target="live['jobs.item']" title="Revenue by customer, November"
  :cancel="calls.cancelJob" :retry="calls.retryJob" :result-route="toFile" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `target` | `LiveTarget<{ id }, JobLike>` | none | the job item read, `live['jobs.item']`; with `job` it is read once for a succeeded job's result |
| `id` | `string` | none | the job to follow |
| `job` | `JobLike` | none | a job the page already holds (a row of `live.jobs`): shown as is, no subscription; wins over `target` |
| `title` | `string \| (job) => string` | its `kind` in words | what it does, with the name of the thing. "Report" is a stopgap: ten reports are ten times "Report" |
| `resultRoute` | `(result, job) => RouteLocationRaw \| undefined` | none | where its result is shown; `undefined` (or no result) hides the Button |
| `resultLabel` | `string` | "Open result" | in place of it: "Download", "To the customers" |
| `outcome` | `(result, job) => string \| { text, warning: true }` | none | what came out, in place of "Done in 40s": "471 of 476 rows, 5 skipped" with a warning sign |
| `cancel` | `MutationTarget<{ id }, undefined, JobLike> \| (job) => Promise` | none | `calls.cancelJob`, or a function of the page; shows Cancel while queued or running |
| `retry` | `MutationTarget<{ id }, undefined, JobLike> \| (job) => Promise` | none | `calls.retryJob`, or a function; shows "Run again" for a failed (dead) job, quietly where that will not help. Leave it out where the way on is another one, in the slot `failure` |
| `variant` | `default \| inline` | `default` | `default` a panel for the one somebody waits for, `inline` a row |

`JobLike` (`job.ts`) is the part of govengers/jobs' view it reads: `{ id, kind, status, progress (percent or null),
progressMessage?, result?, error?, errorClass?, cancelRequested?, createdAt?, startedAt?, finishedAt?, attempt?, maximumAttempts? }`.
The times count from `startedAt`. A job without it counts from `createdAt`: one that is run again in the morning would have the
night in its time, too. Two more say more where the application adds them: `heartbeatAt` (after 30 s without a word of its
worker it says so) and `ahead` ("Waiting, 2 ahead").
`status` and `errorClass` are typed `string`: livewire's generator writes a named Go string type as `string` unless the
application lists it in `generate.Options.Enums`. A status it does not know shows as it is, in a neutral badge.

### JobTray

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `jobs` | `JobLike[]` | required | the last ones of this person, running and ended: a live read of the running ones alone never sees one end |
| `title` | `(job) => string` | required | |
| `target`, `cancel`, `retry`, `resultRoute`, `resultLabel`, `outcome` | as above | none | handed to its rows; the Toast leads to the result, too |

It says how many run, else how many ended since one last looked, and is called "Background jobs" when there is nothing new: the
list, with the one that failed and the results of before, is in reach as long as `jobs` has any. Looked at is one in its list or
on a page where the job is on the screen, by half at least: of one far down in a list the Toast tells all the same, and it counts
as finished until one has scrolled to it. The Toast says the `outcome`, too, as a warning where it is one, and goes once its row is seen. A job that
newer ones have pushed out of `jobs` is no longer counted.

## What it says

| State | Line |
|-------|------|
| queued | "Waiting to start", the bar empty and still |
| running, nothing reported | "Running", a part of the bar travels, the time so far, "12s so far" |
| running | "Row 214 of 476" and "45%, about 2 min left". The time left only from a tenth and ten seconds on; it is reckoned at each report and never grows in between; when that runs out the time so far stands there and says so |
| running, its worker silent | a warning sign, "No update for 1m 15s" |
| the connection is lost for 3 s, and it is not over | a warning sign, "Connection lost 45s ago": what is known is of then, so no time left |
| running, a cancel asked for | "Stopping at the next step", and with a silent worker "Asked to stop, no update for 1m 15s" |
| succeeded | "Done in 3m 40s" or the `outcome`, and when; the bar runs to its end |
| failed | the sign of a failure where the tick of a success stands, the `error` as dark as the name, then what its class means |
| cancelled | "Cancelled at 45%" |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `result` | `{ result, job }` | under a succeeded job with a result: a summary, a download |
| `failure` | `{ job }` | under a failed one: the way to the cause, a Button "Open row 214" |

## Events

| Event | Payload | When |
|-------|---------|------|
| `done` | `JobLike, live` | the job is `succeeded`, `failed` or `cancelled`: once per run, a retried one again, also when it ran while the connection was gone (told by `status` and `finishedAt`). `live` is `false` when it was over before anybody looked: a fast job, or a page opened later |

## With livewire

govengers/jobs' `livewireadapter.Declarations` declares the `jobs` resource (`live.jobs`, `live['jobs.item']`) and, with a
`Write` check, `cancelJob` and `retryJob` (`POST /jobs/{id}/cancel`, `/retry`, answering the view with an `upserts` effect on
`jobs`). Pass the descriptors and the id the start call answered:

```ts
const job = await connection.value.call(calls.startJob, {}, { kind: 'export' })
const toFile = (result: unknown) => ({ name: 'files.detail', params: { id: (result as { fileId: string }).fileId } })
```

For a list, read `live.jobs` once with `useLiveList` and give each row `:job="row" variant="inline"`: one subscription for
the list instead of one per row. The list leaves the result out (`null` in its items), so give the rows
`:target="live['jobs.item']"` too when they offer the result: a row that succeeded without one reads its item once
(`connection.query`), for a finished job does not change.

Cancel and Retry run over the socket; the answer upserts the job into every live read of `jobs`. A running job's cancel is
a request (`cancelRequested`) that its worker honours at the next heartbeat. A refusal shows under the job: 409 (it finished
or was retried meanwhile) as "The job changed meanwhile", anything else through `errorText`; it belongs to that job and
connection, so another `id` or a new pair shows none. With another `id` nothing of the job before
is shown or can be cancelled until the new one is there.

## Agent

"Open result" is a link with `data-action="openResult"`; Cancel and "Run again" carry `data-action` = the mutation's name,
`cancelJob` and `retryJob` where the page gives a function; their names have the title in them, "Cancel: Price list". A lost result read offers Retry as `data-action="retryResult"`. The
bar is a native `<progress>` named by the title. The panel says aloud when it starts, ends or fails, not each percent. The rows of a list have one line together: it says
which of those on the screen ended, with their `outcome`, those of one moment in one go. A worker that went quiet, or a lost connection, is said once.

## Gotchas

- The source is fixed at mount: switching between `job` and `target`, or to another `target`, needs a `:key`. A new `id`
  resubscribes by itself.
- `done` fires for finished rows of a list too: look at `live`, or listen on the one you started.
- The result is the handler's JSON (`jobs.SetResult`, at most 64 KiB): a reference and a summary, never shown raw. The
  retention deletes finished jobs (7 days by default), and with them the result: a refused item read shows none, a server
  that was busy or broken is asked again by Retry.
- `progress` is `null` until the attempt's first report and again after a claim. A failed job keeps the progress of its last attempt.
- For half a second after a Button took the place of another, or another job that of the one before, a press does nothing: it was meant for the one before
  ([steady](../../steady.md)).
- On paper stands how it went. Cancel, Run again and the result button are not printed.
- `JobTray` needs [Toast](../../Toast/Toast.md) mounted in the frame.
