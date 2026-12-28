---
name: theme
tier: primitive
group: Modules
line: Light, dark or the system's theme, remembered per user
intent: [dark mode, theme toggle, color scheme, light mode]
uses: []
livewire: false
status: ready
laws: [aesthetic-usability-effect, cognitive-bias, von-restorff-effect]
---

# theme

`useTheme()` (D35, D37): `light | dark | auto`, `auto` by default, applied as `data-theme` on
`<html>`, kept in `localStorage`, optionally mirrored to a user setting through `persist`. A
single file, `ui/theme.ts`; `ui-copy` copies the file. The toggle lives in the shell's user menu.

## When to use it

- Once in the shell; the user menu or the settings page changes it.

## Use something else when

- Another look, with its own type and shapes: [Choosing a look](../patterns/choosing-a-look.md).
- The page on which people choose it: [SettingsPage](../pages/SettingsPage/SettingsPage.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `base.css`, `format.ts`, `messages.ts`, `theme.ts`, `tokens.css` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `theme.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

