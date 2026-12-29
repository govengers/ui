---
date: 29.12.2026
workbook: maintain-collection
project: govengers/ui
outcome: done
duration: ~5 h
groomed: no
---

## Task
Spoken feedback for developers in every project and on this site (D209, D210), the workbook that works it off, and the copy command as TypeScript for Bun (D208).

## What went wrong on first try
- The desk stood in `ui/blocks/Commentary/desk/` -> a project's `src/` is compiled with the browser's types only, and `just template-check` failed over `node:fs` -> it stands in `scripts/commentary/`, and a card can name such a folder with `scripts:` (fixed now: yes).
- A microphone that sends nothing, not even silence -> `MediaRecorder` never fires `start`, and the panel waited for ever -> eight seconds, then it says so (fixed now: yes, `voice.ts`).
- Vite 8.4 reads `vite.config.ts` and everything it imports for its next loader -> a warning at every start of a new project over imports without a file ending -> `.ts` in `scripts/commentary/`, `allowImportingTsExtensions` in the template (fixed now: yes; `demo/vite.config.ts` in `TODO.md`).
- `scripts/build.test.ts` loaded the template's `vite.config.ts` where it stands -> what it imports is there only in a project -> the test points it at the root (fixed now: yes).
- A trial of the capture of a tab in the browser of the container -> `playwright run-server` drops the flags of a launch without a word -> `run-server --unsafe`, `channel: 'chromium'`, `--auto-accept-this-tab-capture`.

## Instructions that were wrong or missing
- workbooks/work-through-feedback/stages/02-cut: an agent that worked through a first commentary put "which reports came in each month" under larger, for want of a read it could have written itself / a chart over tables that are there is quick, and what nobody said is decided and named (fixed now: yes)
- the same, 03-fix: did not say who commits, nor that a picture right after a save shows the page from before (fixed now: yes)
- templates/project/App.vue: every project has a page that fills the screen since D211, and with areas at the top they stood elsewhere on it / `wide` (fixed now: yes)

## Pieces that did not fit
- The pretend microphone of a test, a `MediaStreamDestination` without a source, sends no sound at all. A real one always sends silence: a quiet constant source stands for it.

## Time sinks
- Recording across a new page: what is on its way when a page goes is lost, so each second is kept by itself, with a sign of life beside it; without that a silent stretch was timed too short.

## Suggested improvements (for grooming)
- script template-check: say at its first error which piece brought the file; the compiler names only the file.
- pattern: a tool that only developers see (`isOpen`, a lazy import behind it, a plugin that serves only while developing) will be wanted a second time.
