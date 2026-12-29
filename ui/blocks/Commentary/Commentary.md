---
name: Commentary
tier: block
group: Agents
line: A developer uses the page and says what they think; voice, pointer and presses become tasks for the agent
intent: [audio commentary, voice feedback, spoken review, think aloud, screen recording, developer feedback, transcribe, dictate changes, walkthrough, feedback tool, click tracking, session recording]
uses: [Button, Checkbox, CopyButton, Field, Icon, Popover, Select, format, modal, shortcuts]
livewire: false
scripts: commentary
status: ready
laws: [teslers-law, law-of-proximity, doherty-threshold]
---

# Commentary

A developer walks through the application and talks: "this button is too small, and when I press here the row jumps". The voice is
recorded, and on the same clock where the pointer rests, what is pressed, typed into and opened, with a picture at each press. Handed over, the
voice is written down, and at each word stands what it was said about: a button with its name, its call and the file of its
component. An agent makes quick fixes and larger tasks of it (`workbooks/work-through-feedback/`). It is for developers: `ui/stage.ts` says where it is there.

## When to use it

- In every application, on development systems. A project started with the copy command has it.
- In production for administrators, when the project says so: `commentary: 'admins'` in `src/feedback.ts`.

## Use something else when

- The people who use the application report something: [FeedbackCapture](../FeedbackCapture/FeedbackCapture.md).
- One remark on one record: [Activity](../Activity/Activity.md).
- A voice note is part of the work: a recorder in the form of its record, [FileUpload](../FileUpload/FileUpload.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `scripts/commentary/vite.ts` | to wire it: the call below | the desk in the dev server |
| `types.ts` | to read a recording | what is in `recording.json` |
| `recorder.ts`, `events.ts`, `target.ts`, `voice.ts`, `pictures.ts`, `keep.ts`, `deliver.ts` | only to change it | the recording; the log; how a thing is described; the microphone; the pictures; what is kept in the browser; where it goes |
| `Commentary.vue`, `CommentaryStart.vue`, `CommentaryDone.vue`, `edge.ts` | only to change it | what is seen, and where it stands |
| in `scripts/commentary/`: `run.ts`, `desk.ts`, `save.ts`, `transcribe.ts`, `timeline.ts` | only to change it | the command, the folder, the words, `commentary.md` |

Do not load:

| Skip | Why |
|------|-----|
| `Commentary.demo.vue`, `pretend.ts`, `*.test.ts` | demo and tests are not copied and not needed to use it |

```vue
<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { feedbackBuffer } from '@/ui/blocks/FeedbackCapture/feedback'
import { isOpen } from '@/ui/stage'

// Behind `v-if`: in production nobody downloads it.
const Commentary = defineAsyncComponent(() => import('@/ui/blocks/Commentary/Commentary.vue'))
const commentary = computed(() => isOpen('dev'))
</script>
<template>
  <Commentary v-if="commentary" app="Strazze" :problems="() => feedbackBuffer()?.entries() ?? []" />
</template>
```

```ts
// vite.config.ts: the desk that takes a recording into the project
import { commentaryDesk } from './scripts/commentary/vite.ts'
export default defineConfig({ plugins: [vue(), commentaryDesk()] })
// tsconfig.json, where a project was not made by `copy.ts start`: "allowImportingTsExtensions": true
// package.json: "commentary": "bun scripts/commentary/run.ts"
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `app` | `string` | the host of the address | what the recording calls the application |
| `version` | `string` | none | the build, `import.meta.env.VITE_APP_VERSION` |
| `problems` | `() => readonly Problem[]` | none | errors and failed requests, all of them each time: the entries of `feedbackBuffer()`. Those that come while somebody speaks go along |
| `preview` | `boolean` | `false` | it stands in the page and answers no keys; docs only |
| `recorder` | `Recorder` | the one of the tab | tests and docs only |

## Events

None: it hands over by itself.

## Slots

None.

## Keys

| Key | Does |
|-----|------|
| Ctrl or Cmd + Shift + K | opens the panel; while it records: stops and hands over |
| Ctrl or Cmd + Shift + M | marks what the pointer is on: "this is important" |
| Alt + click | points at a thing without pressing it; while Alt is held a frame shows what would be meant |
| arrows, on the edge | move it along the side of the window, or to the other side |

They work in fields, under a dialog and in an application that is shown in a frame.

## What goes along

| What | How |
|------|-----|
| the voice | as webm or m4a in stretches: a pause or a page that is loaded anew begins the next one |
| the pointer | what it rested on for 150 ms, and its way, twenty points a second |
| presses, drags, marks, chosen text, scrolling, named keys and chords | with their moment. Of a field: that something was typed, never what |
| addresses, `data-page`, theme and look, errors | when they change |
| a thing | page, part, role, name, `data-action`, field name, path, size, pieces, and with the dev server the files of its components |
| pictures | of this tab, when somebody allows it: at each press, mark and new page, with a ring where the pointer was |

## Where it goes

With the dev server into `.feedback/<time>/` of the project, which git ignores: `recording.json`, the voice, the pictures, and once it is written down
`transcript.json` and `commentary.md`. Anywhere else the browser saves one file, `commentary-<time>.json`, and `bun run commentary <file>` makes the same folder of it.

| Command | Does |
|---------|------|
| `bun run commentary` | writes down what is not yet, and lists all |
| `bun run commentary <file or folder>` | this one |
| `bun run commentary wait` | ends when there is one that nobody works through: an agent runs it in the background and is called when somebody has spoken |

| Variable | What |
|----------|------|
| `OPENROUTER_API_KEY` (or `COMMENTARY_KEY`, `CLAUDE_OPENROUTER_API_KEY`) | the key for the words, in the environment of the dev server or in `.env.local`. Without one everything else is kept, and the panel says what is missing |
| `COMMENTARY_MODEL` | another model than `elevenlabs/scribe-v3`; it has to know the time of each word |
| `COMMENTARY_URL` | a server of your own that answers like OpenAI's `/v1/audio/transcriptions`: no word leaves the house |

## Agent

A `section` with the label `ui.commentary` at the side of the window; its Buttons are named, starting is `data-action="startCommentary"`. An agent does not
speak: it reads `commentary.md`. Everything under `[data-commentary]` is left out of the recording.

## Texts

All in `ui.*`; put together in the code: `ui.commentaryDenied`, `ui.commentaryNoMicrophone`, `ui.commentaryNoSound`, `ui.commentaryNoRecorder`, `ui.commentaryGone`, `ui.commentaryFailed`, `ui.commentaryKept`.

## Gotchas

- The voice goes to a service outside unless `COMMENTARY_URL` names one of your own. Pictures and names of things show what is
  on the page: record on test data.
- The microphone needs `localhost` or HTTPS: a dev server opened by its address in the network has none.
- It belongs to the tab. A new page in it goes on with the recording, without pictures until somebody allows them again; what is opened in another tab is
  not recorded.
- A tab that was closed loses its last second: the panel offers the rest the next time. Where the browser keeps nothing (its disk is full) the panel says so
  while somebody speaks, and the browser asks before the page is left.
- Whether the browser has saved the file nobody tells: it stays in the browser, to be saved again, until somebody closes the panel.
- When the component goes while it records (an administrator signs out), it pauses after two seconds: nobody is recorded without a way to stop it.
- A browser that a script drives (`navigator.webdriver`) does not see it, so it is on no picture of a review.
- Names of components are often misheard. `commentary.md` has the things as they are written, so an agent goes by them.
- The files of components are only known while Vite serves the application. In a build a thing is found by `data-page`, `data-action` and its pieces.
- The desk takes files from its own pages only, writes to `.feedback/` and nowhere else, and is not in a build.
