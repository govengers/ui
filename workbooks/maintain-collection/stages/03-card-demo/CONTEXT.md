# Stage 03: card and demo

## Input
The built files.

## Process
1. The card `<Name>.md` is the contract, the page on the site and the row in every list. Its front matter:
   `name`, `tier`, `group` (one of `groups` in `scripts/cards.ts`), `line` (what it is, 110 characters at most), `intent` (the words a
   person would say, the most telling first), `uses` (every piece and module the code imports), `livewire`, `status`, `laws` (0 to 4 slugs).
2. Its body, in this order: one paragraph; `## When to use it`, one to three lines; `## Use something else when`, a condition per line with a link to the better
   piece; `## Load`, with a "Do not load" table whose `Skip` column names the files a project does not get; Props; Slots; Events; "With livewire" for a block;
   Agent; Texts (the `ui.*` keys; one that the code puts together stands here by its whole name, each of them, or a copy does not bring it); Gotchas, each something that bit somebody. The tables are read by scripts, keep their heads:
   `Prop | Type | Default | Notes`, `Event | Payload | When`, `Slot | Content`, with `Props` between them where a slot hands something on. Default is `required`, `none` or the value.
   "When", "Something else" and Gotchas are lists: a line without `- ` in front, or two spaces when it goes on, does not reach the page.
   A `|` inside a cell is written `\|`, also in code. A model for a small piece: `ui/CopyButton/CopyButton.md`, with its demo and its test beside it.
   The usual call, where one line of props does not say it, stands behind the tables of `## Load` as a `vue` block with its imports: the page shows it
   first. A piece whose demo only works on this site gets `## Example` with one that works in a project.
3. `<Name>.demo.vue`: a `<section>` with an `<h2>` for each thing a reader wants to do, the most usual first. A section is published as an example with the script and
   the style it uses, so what it needs stands at the top level of the script. Content of the trade, no "Item 1". States that have to be seen: loading, empty, error,
   disabled, the longest text; of these the ones the piece has. A block runs over `demo/src/fake/api.ts`. The page takes the first section that imports only what a project
   gets (pieces, modules, `@/api/`, a picture), shows no preview (`inline`) and has at most 4500 characters with its script and style; where all are longer, the shortest.
   `## Example` on the card goes before them. So let the first one be like that;
   above it stands the command for the pieces it takes besides. `demo/dist/ui/<Name>.md` (`ui/blocks/`, `pages/`) shows what was taken after `bun run build`: a page over its budget (`scripts/site/check.ts`, 18 KB for a piece) loses its example first, `llms.txt` its longer lines, both
   without a word. Then the build fails: a sentence has to go from the card.
   The first section is the piece's picture in the gallery and its stage, too: one realistic use, the piece at its best. The stage opens what lies behind its first button and
   gives the controls to the component in it with the most props. Three lists in `scripts/pieces/data.ts` hold what no script can tell: `known`, wide without
   `container-type` in its CSS; `always`, acts on the whole document as it starts (a tour, a layer over the page); `still`, props the first section cannot answer.
4. A recipe also has `## When copying`: what is still a customer's after `copy --as` has renamed it, file by file. Its descriptor import carries the line
   `// In a project: import ... from '@/api/api'` above it.
5. A pattern: one task from beginning to end, 6 KB at most, with a `ts` or `vue` block somebody can paste. Its place in the list of guides stands in
   `demo/src/site/guides/situations.ts`. A knowledge note as the README of its folder says.

## Output
```
card: <path>   demo: <n> examples   laws: <slugs>
```

## Completion
Proceed to `04-gates`.
