---
name: FeedbackCapture
tier: block
group: Messages
line: Report a problem in one sentence; errors, browser and a picture go along
intent: [bug report, support request, screenshot, feedback, report a bug, send feedback, feature request, console log capture, screenshot report]
uses: [Button, Checkbox, CopyButton, Dialog, Disclosure, Field, Icon, SegmentedControl, Textarea, Toast, focus, submit, zoom]
livewire: true
status: ready
laws: [postels-law, teslers-law, peak-end-rule]
---

# FeedbackCapture

Somebody says what went wrong and goes back to work (D65). Asked is one sentence: "What happened?", "What would
help you?" or "What do you want to know?", and for a problem how much it gets in the way. What a developer
needs besides is frozen when it opens: the last errors, warnings and failed requests from the ring buffer that
`installFeedbackBuffer()` keeps, the page, the browser, and through a hook a picture of the page before the dialog
covers it. All of it can be seen in words, each line can stay here, and on the picture one hides names and
amounts, closer on a phone. "Raw data" prints the very report that is sent. Credentials are redacted before they enter the buffer.

## When to use it

- One entry in the account menu, on every page: a problem, an idea, a question.
- "Report this" beside an error, with `prefill`: what it is about stands there, only the sentence is missing.

## Use something else when

- Reading what people sent, and deciding what becomes of it: [Feedback](../../../pages/Feedback/Feedback.md).
- Any other short form: [Dialog](../../Dialog/Dialog.md).
- Files as evidence: [FileUpload](../FileUpload/FileUpload.md).
- A question to the agent: [AgentDock](../AgentDock/AgentDock.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `feedback.ts` | to use it: the types and `installFeedbackBuffer` | what a report is |
| `FeedbackCapture.vue`, `FeedbackShot.vue`, `FeedbackDetails.vue`, `FeedbackLine.vue`, `drafts.ts`, `outbox.ts`, `describe.ts`, `redact.ts` | only to change it | the form, the picture, the lines and one of them, what was begun and lies aside, what waits for a connection, the words, what is masked |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `FeedbackCapture.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<FeedbackCapture v-model="feedbackOpen" :send="calls.createFeedback" :version="version" :screenshot="picture"
  :receipt="({ id }) => id" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state, `v-model` |
| `send` | `MutationTarget<NoParameters, FeedbackReport, Answer>` | required | the create call, `calls.createFeedback`; the report is its body |
| `receipt` | `(answer: Answer) => string \| undefined` | none | how it can be asked for later, from what the server answers, typed by `send`: "Thank you. Your report number is FB-214." |
| `prefill` | `{ type?, text?, about? }` | none | for "Report this": `about` stands under the field and goes along, `text` is a first sentence for it. With another `about` it is another report, and the one that was begun waits |
| `buffer` | `FeedbackBuffer \| undefined` | the installed one | where the entries come from; none installed means no entries |
| `screenshot` | `() => Promise<string \| null \| undefined>` | none | the page as a data URL; runs before the dialog shows; after a failure or 3 s it opens without a picture |
| `version` | `string \| undefined` | none | the build, for the environment |
| `inline` | `boolean` | `false` | it stands in the page, on one that is only this: without X, "Start over" in place of Cancel; frozen at mount |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `false` | Cancel, Escape, X, or it went through |
| `sent` | `FeedbackReport, answer` | the server took it. The thank you is said already, as a Toast |

## Exposes

`capturing` (a ref): true while the screenshot hook runs, before the dialog shows; a trigger
button can show it as loading.

## What it does when

| When | It |
|------|----|
| an idea or a question | leaves the technical details out until somebody ticks them, and asks for no severity |
| Send without a word | says so at the field and puts the focus there |
| a place could not be painted black | does not send, says so beside the picture and in it, until another try holds or the picture is removed, also when the page was left meanwhile |
| Send, and while it runs | nothing in it can be changed: what is there goes |
| no connection | keeps the report, says so in a Toast, and sends it when there is one, also from another page of the application. The browser asks before the tab is closed, which loses it |
| the server is busy then | asks it again after 5, 15 and 60 s, then says so with Retry. The report lies aside meanwhile: without the Toast the next form that opens has it |
| the server refuses it then | says why in a Toast, and "Open the report" brings it back into the form: the one it came from, or another for the same `send` that is on the page. With none there the Toast says that the draft is kept, and the next form that opens has it. A report that was begun meanwhile makes room and comes after it |
| the server refuses at once | stays open, with everything in it and the reason; what it says about a field stands there |
| the server says nothing | gives up after 60 s, and is free again with everything in it |
| Start over in the page, and Send | waits for the new picture: the old one never goes with the new words |
| no answer, and Send again | sends the same Idempotency-Key as long as nothing was changed, also after the page was left: one report, not two |
| Start over | empties it and takes the errors and the picture anew. A Toast brings the draft back with Undo |
| Cancel | keeps all of it: the words, what was left out, the picture and what is hidden in it. Opened again it says so and offers "Start over", which takes everything anew. The page may be left meanwhile; it is kept for whoever is signed in, as long as the tab is open |

## The modules

`feedback.ts`: `installFeedbackBuffer({ size = 50, levels = ['error', 'warn'], host?, now? })`
wraps `console`, `fetch` (records answers that are not ok, and network failures; not aborts) and
listens to `error` and `unhandledrejection`; it answers `{ entries, push, clear, uninstall }`; `push` redacts and clips like the recorded
entries, so a failed socket call can go in as it is.
Called again without a host it answers the installed buffer (hot reload). `collectEnvironment`
(URL with every query and fragment value masked, user agent, language, time zone, viewport, screen, pixel ratio, colour scheme, online,
version), `runScreenshotHook` (the hook with a 3 s limit), `buildReport` (frozen; `left` are the entries that stay
here), `previewText`. `describe.ts` says it in words: `browserOf`, `pathOf`, `lineOf`, and `cover` paints places black.

`redact.ts`: `secretKey`, `redactValue` (secret keys masked with their subtree at any depth,
cycles and depth cut, errors as name, message, stack), `redactText` (text that is JSON is
redacted as a value, also JSON inside JSON; else `key=value`, `"key": "value"` and escaped
`\"key\"` pairs, an object or array value with its whole subtree, `Authorization:` and `Cookie:`
lines to their end, `Bearer x`, JWTs, `user:pass@` in URLs; an escaped string is read through
its levels of escaping, so an escaped quote inside a password does not end it), `redactUrl` (the
page: every query and fragment value) and `redactRequestUrl` (a request: secret-named values and
`code`, `key`, `state`, names percent-decoded first; other query values such as `?filter=` stay for debugging). Substring
matching over-redacts on purpose. Text is cut to 8000 characters before it is scrubbed, also a
string inside a logged object. A console line is redacted per argument and then as the whole line
(with `%s` directives substituted). An argument or `%s` value right after a secret key
(`console.error('token:', t)`, `('token=%s', t)`) is masked whole, spaces and quotes included.

## With livewire

```ts
// main.ts, before anything logs
installFeedbackBuffer()
```

The report goes over REST (`pair.client.call`), not the socket: people report problems most when the connection is
the problem. The server side is a plain create mutation; it caps the body size (a picture is a data URL of some
hundred KB), stamps the actor itself and answers the number that `receipt` reads.

The picture with `html2canvas-pro` (D34; the one dependency this block suggests, the project adds it). What nobody
may ever see is taken out by the hook, not left to the one who covers it:

```ts
const picture = async () => (await html2canvas(document.body, {
  scale: 0.5, ignoreElements: (one) => one.matches('[type=password], [data-private]'),
})).toDataURL('image/jpeg', 0.7)
```

## Keys

| Key | On | Does |
|-----|----|------|
| Ctrl or Cmd + Enter | the text | sends |
| Enter | the large picture | hides a line in the middle of what is seen |
| arrows, with Shift | the large picture | push the last black place, change its size |
| Backspace | the large picture | takes the last one away |
| `+` `-` `0` | the large picture | larger, smaller, the whole picture |

By pointer one drags over a place, or presses once and a small area is hidden: a quarter of the width, a line high. Two fingers or the Buttons make the picture
larger; "Move the screenshot" turns the finger and the mouse into a hand that moves it.

## Agent

A dialog named "Send feedback". Fields `type`, `severity`, `text`, `technical`; Send carries `data-action` =
`send.name`. An agent may fill it; the send pauses for the user like every mutation in drive mode (D52).

## Texts

All in `ui.*`; put together in the code: `ui.severityLow`, `ui.severityMedium`, `ui.severityHigh`, `ui.severityCritical`.

## Gotchas

- Install the buffer first in `main.ts`: lines logged before it are not recorded, and a client
  that captured `fetch` before the install (`options.fetch = fetch`) bypasses it. livewire's
  Client looks `fetch` up per request, so it is recorded.
- The user's own text is sent as typed, not redacted.
- What is covered is painted into the picture as soon as it lies there: closing the picture by Escape or X keeps it, and the
  server never has what was under it. A place that could not be painted does not stay black, and Send waits for it. A
  picture that is left out and added again is as black as it was.
- XHR and WebSocket frames are not recorded; failed livewire calls over the socket show up as the
  console errors the app logs for them.
- A Toast says the thank you: the frame mounts `<Toast />` once.
