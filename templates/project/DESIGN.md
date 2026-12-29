# Design contract

The one look of this product. Every page is built against this file; `bun run lint` checks the
mechanical part. Changing it is a decision, written down below with its date.

## Direction

- Product: <one sentence: what it is and for whom>
- Tone: <one sentence: how it should feel to use>
- Three adjectives: <calm, dense, precise>
- The user must never feel: <lost, rushed, unsure whether it saved>

## Look

- Look: `%LOOK%`, from govengers/ui @ %COMMIT%: %SUITS%
- Tokens: `src/ui/presets/%LOOK%.css`, over the defaults in `src/ui/tokens.css`. Changed there: nothing. After a change: `bun run contrast`
- Letters: %LETTERS% (OFL, self-hosted: `src/ui/fonts/%LOOK%.css` and the files it names)
- Frame: `AppShell layout="%LAYOUT%"`, set once in `src/App.vue`
- Themes: light and dark, following the system (`useTheme`, switched in the account menu)
- Density: comfortable
- What every token is for: ui/tokens.md in govengers/ui, https://govengers.github.io/ui/ui/tokens.md

## Page recipes in use

| Recipe | Pages |
|--------|-------|
| %START% | <home> |
| %LIST% | <one per kind of record> |
| DetailPage | <one record> |
| SettingsPage | <settings> |
| Feedback | feedback.list, in every project; `src/feedback.ts` switches it off when somebody asks for that |
| LoginPage | auth.login, auth.loggedOut, in a project with sign-in |

## Rules

1. A new page picks a recipe above or gets an exception below before it is built.
2. What more than one page uses lives in `src/ui/`; a part of one page stands beside it in `src/pages/<Area>/`. Need a component: copy it from govengers/ui first (`node copy.mjs <Name>`);
   otherwise write it in `src/ui/<Name>/` in the same style and add it to `src/ui/INDEX.md`.
3. No colour, length or font that is not a token. Hover styles sit inside
   `@media (hover: hover)`; heights use `dvh`, never `vh`. A hovered, focused, selected or current
   element changes its colour, never its size, weight or place; motion takes its time from
   `--ui-duration-*`. `bun run lint` says it.
4. One primary action per page, in the `PageHeader`. `danger` only for destructive actions.
5. Every page root carries `data-page`, every mutating button `data-action`, every field `name`.
6. Agent drive mode: submits of <none> may run unattended; everything else pauses on the submit.

## Exceptions

| Page | Closest recipe | Why | Date |
|------|----------------|-----|------|

## Decisions

| Date | What changed | Why |
|------|--------------|-----|
| %DATE% | set up in the look %LOOK% | |
