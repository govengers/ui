# Stage 01: preflight

## Input
The human's request: which product, for whom, in which folder; perhaps a look.

## Process
1. The folder. It has a `DESIGN.md` that names a look and `docs/ui/workbooks/`: it is set up already. Stop, say so, name `copy-piece` and
   `build-page`. `src/ui/` alone means that somebody copied a piece: go on, the files that are there stay. It is to get another look or a brand: `copy look <look>` instead of stage 02, then go on with stage 03. An empty folder is fine; so is a Vite project, its files stay.
   An app with its own frame that wants a few pieces and no new look: `patterns/adding-to-an-app-that-exists.md`, not this workbook.
2. The look. The human named one: take it. A website or a brand guide is there: `derive-brand` comes first (skill
   `ui-brand`, in a checkout). It leaves two names: `look` here is the one of the eight it was blended from, the brand's own preset comes in
   with stage 03. Otherwise read the table of looks, take the row whose "For" fits the people who use the product (of two that fit alike,
   the one the last project did not take), and say which and why in one sentence. All eight stand in https://govengers.github.io/ui/looks
   to look at. Never mix two.
3. The data. A govengers/livewire server is there and its generator can write `src/api/` today: `--livewire`, with sign-in, session and the
   generated client; nothing of that project compiles before. Anything else, also a server that is only being built: without it, the data lives in the
   browser, and the end of `patterns/working-without-a-backend.md` leads to the server later.
4. The product's name as the frame shows it. None yet: ask once, or use a plain word for the job ("Invoices").

## Output
```
folder: <path>, <empty|has files>
look: <one of the eight>, because <one sentence>   brand: <name of its preset|none>   data: <in the browser|livewire>
name: <name>
```

## Completion
Proceed to `02-start`.
