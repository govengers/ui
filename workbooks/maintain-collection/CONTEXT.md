# maintain-collection (L1)

Add or change a piece, a recipe, a token, a look, a text, an icon, a pattern or a knowledge note in this repository. Every piece has a
card, a demo, tests for what a person meets, and pictures somebody looked at. `INDEX.md`, the site, the published files and the copy command
are made from the card and the code; what these cannot say stands in three short lists, stage 03.

## Load

| Resource | When | Why |
|----------|------|-----|
| `stages/<current>/CONTEXT.md` | always | contract |
| `INDEX.md` | stage 01 | does a piece answer the need already |
| the closest existing piece: card, code, demo | stage 02 | the pattern to follow |
| `ui/tokens.md` | stage 02 | what each token, movement and font is for |
| `patterns/showing-a-change.md` | stage 02, when something appears, goes or moves | whether it should move at all |
| the cards of the modules it could use: `place`, `modal`, `focus`, `listbox`, `fit`, `drag`, `undo`, `changed`, `submit`, `format`, `now` | stage 02 | what is solved once already |
| `workbooks/review-ui/checklist.md` | stage 04 | what the pictures are judged by |
| `knowledge/laws-of-ux/README.md` | stage 03 | which laws the card names |
| `docs/design.md`, the last twenty decisions, and those a search finds | stage 01, for a convention | what was decided and why |
| `workbooks/_shared/learn/CONTEXT.md` | last stage | what to write down |

## Do not load

| Resource | Why |
|----------|-----|
| `pages/`, `demo/src/samples/` for a primitive or block | a piece does not know its pages |
| `scripts/site/`, `scripts/copy/` | they read the cards; a card in shape needs no change there |
| `ui/tokens.css` whole | the card says what a token is for; open the group you change |

## Stages

1. `01-place`: kind, name, folder, what it extends or replaces
2. `02-build`: code in the conventions, tests for what branches and for what a person meets
3. `03-card-demo`: the card, a demo that is also the example on the site
4. `04-gates`: scripts, pictures, the site and a project made from it
5. `05-learn`: what the next run should know
