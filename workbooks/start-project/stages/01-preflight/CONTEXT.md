# Stage 01: preflight

## Input
The human's request: which product, for whom, in which folder; perhaps a look.

## Process
1. The folder. It has a `DESIGN.md` or `src/ui/tokens.css`: it is set up already. Stop, say so, name `copy-piece` and
   `build-page`. It is to get another look or a brand: `copy look <look>` instead of stage 02, then go on with stage 03. An empty folder is fine; so is a Vite project, its files stay.
   An app with its own frame that wants a few pieces and no new look: `patterns/adding-to-an-app-that-exists.md`, not this workbook.
2. The look. The human named one: take it. A website or a brand guide is there: `derive-brand` comes first (skill
   `ui-brand`, in a checkout). It leaves two names: `look` here is the one of the eight it was blended from, the brand's own preset comes in
   with stage 03. Otherwise read the table of looks, set aside those of the last projects, take the row whose "For"
   fits the people who use the product, and say which and why in one sentence. All eight stand in https://govengers.github.io/ui/looks
   to look at. Never mix two.
3. The data. A govengers/livewire server exists, or is built at the same time: `--livewire`, with sign-in, session and the
   generated client. Anything else: without it, the data lives in the browser until there is a server.
4. The product's name as the frame shows it. None yet: ask once, or use a plain word for the job ("Invoices").

## Output
```
folder: <path>, <empty|has files>
look: <one of the eight>, because <one sentence>   brand: <name of its preset|none>   data: <in the browser|livewire>
name: <name>
```

## Completion
Proceed to `02-start`.
