# Stage 03: card and demo

## Input
The built files.

## Process
1. The card `<Name>.md` is the contract, the page on the site and the row in every list. Its front matter:
   `name`, `tier`, `group` (one of `groups` in `scripts/cards.ts`), `line` (what it is, 110 characters at most, no colon followed by a space), `intent` (the words a
   person would say, the most telling first), `uses` (every piece and module the code imports), `livewire`, `status`, `laws` (0 to 4 slugs).
2. Its body, in this order: one paragraph; `## When to use it`, one to three lines; `## Use something else when`, a condition per line with a link to the better
   piece; `## Load`, with a "Do not load" table whose `Skip` column names the files a project does not get; Props; Slots; Events; "With livewire" for a block;
   Agent; Messages; Gotchas, each something that bit somebody. The tables are read by scripts, keep their heads:
   `Prop | Type | Default | Notes`, `Event | Payload | When`, `Slot | Props | Content`. Default is `required`, `none` or the value.
3. `<Name>.demo.vue`: a `<section>` with an `<h2>` for each thing a reader wants to do, the most usual first. A section is published as an example with the script and
   the style it uses, so what it needs stands at the top level of the script. Content of the trade, no "Item 1". States that have to be seen: loading, empty, error,
   disabled, the longest text. A block runs over `demo/src/fake/api.ts`.
4. A recipe also has `## When copying`: what is still a customer's after `copy --as` has renamed it, file by file. Its descriptor import carries the line
   `// In a project: import ... from '@/api/api'` above it.
5. A pattern: one task from beginning to end, 6 KB at most, with a `ts` or `vue` block somebody can paste. A knowledge note as the README of its folder says.

## Output
```
card: <path>   demo: <n> examples   laws: <slugs>
```

## Completion
Proceed to `04-gates`.
