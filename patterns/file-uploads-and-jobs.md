---
name: File uploads and background jobs
tier: pattern
line: Uploads, background jobs and how both report back
intent: [import, export, attachments, upload a file, background job, long-running task, progress]
uses: [FileUpload, FileTile, JobProgress, Stepper, Toast, Banner]
livewire: true
status: ready
---

# File uploads and background jobs

Anything that takes longer than a request is a job (`govengers/jobs`, D29); anything that is a
file goes through a livewire upload target.

## Uploads

`FileUpload` with `upload = uploads.uploadFile` and `files = live.files`: each file shows its share of the
bytes sent, can be stopped and tried again, and gives way to the server's row, so the list is live by
construction. `anywhere="Drop to add to job 2214"` lets the whole window take files; pasted screenshots and,
on phones, the camera work without a word. Give it `accept`, `maxSize` and `maxFiles`: what does not fit is
refused with its reason before anything is sent. The server checks again.

A page that has its own list of files takes `DropOverlay` and `useUploads` alone. Files that are only
shown, in a message or on a ticket, are `FileTile`s.

## Jobs

Start with a call (`calls.startJob`), keep the `id` it answers, and show that job. govengers/jobs' `livewireadapter` declares the
read and the two calls; without `:cancel` or `:retry` that button is not there:

```vue
<JobProgress v-if="jobId" :key="jobId" :id="jobId" :target="live['jobs.item']" title="Revenue by customer, November"
  :cancel="calls.cancelJob" :retry="calls.retryJob" :result-route="toFile" />
```

 The handler's `SetResult` is the job's `result`; the
page's `resultRoute` turns it into a route, the block offers "Open result" and the agent's
background mode redirects there (D29). Imports and exports are jobs:
"save then watch" in a `Stepper`'s last step. Give it a `title` with the name of the thing, "Revenue by
customer, November", and let an import say what came out with `outcome`: "471 of 476 rows, 5 skipped".

Nobody has to stay on the page: `JobTray` in the frame's top bar shows how many run and says with a Toast
when one ends that is not on the screen. The server tells the job's `startedAt` and `heartbeatAt` along, if it can: then
the time left is right from the first look, and a worker that went quiet is noticed.

## Feedback

For a job `JobTray` does it. Any other work the user is not looking at is a `Toast`: `busy` when it
starts, and with the same `key` how it ended, with an action to open the result; a `Banner` on the
page when the page itself is the result.
