---
name: ProgressBar
tier: primitive
group: Figures
line: How far something that runs has come, as a thin line; it says so when nobody knows
intent: [progress bar, loading bar, indeterminate progress, upload progress, linear progress, busy line]
uses: [format]
livewire: false
status: ready
laws: [doherty-threshold, goal-gradient-effect]
---

# ProgressBar

A line that fills while something runs. Without a value a part of it travels: it runs, and nobody can tell how
long. It never shows a share it was not told, and it never stands at 100% while something still goes on.

## When to use it

- Work with a known amount: bytes of a file, rows of an import, papers of an index.
- Work without one, for longer than a second or two, with a sentence beside it that says what happens.

## Use something else when

- A whole job with its state, Cancel and its result: [JobProgress](../blocks/JobProgress/JobProgress.md).
- A file on its way: [FileTile](../FileTile/FileTile.md) has the bar in it.
- An amount against its limit that does not run: [Meter](../Meter/Meter.md).
- A share of a whole as a figure: [ProgressRing](../ProgressRing/ProgressRing.md).
- A press that is answered in a moment: `loading` of [Button](../Button/Button.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ProgressBar.vue` | only to change it | the bar |
| `ui/tokens.css` | only when changing the look | `--ui-track`, `--ui-info` |

Do not load:

| Skip | Why |
|------|-----|
| `ProgressBar.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what runs, for a screen reader: "Uploading plan.pdf" |
| `value` | `number` | none | 0 to 1. Without it nobody knows how far it is |
| `still` | `boolean` | `false` | it waits, or it stopped: grey, and it keeps what it had |
| `size` | `sm \| md` | `sm` | 4 and 8 px high |

The filled part has the colour of work in progress (`--ui-info`), as a Badge has it that says so.
`--ui-progress` on it or around it gives it another one.

## Motion

The filled part goes from the old value to the new one in `--ui-duration-move`, by a transform. Without a value a
quarter of the line travels once in 1.6 s. Its place at rest is the middle, pale: so it stands under reduced motion and in
a page or a picture without animations, where at the start it would look like a quarter done.

## Agent

A native `<progress>` with `label` as its name and the percentage as its value; without a value it is indeterminate.

## Gotchas

- `value` is a fraction, never 45. A server that counts to 100 is divided by 100.
- Say in words beside it what runs and how much is left. A bar alone answers neither.
- When everything is sent and the server still works, take the value away instead of leaving it at 1.
