---
name: theme
tier: primitive
group: Modules
line: Light, dark or the system's theme, density and motion, chosen by a person and remembered
intent: [dark mode, theme switcher, theme toggle, color scheme, light mode, density, compact mode, reduce motion, appearance settings, display preferences]
uses: [media]
livewire: false
status: ready
laws: [aesthetic-usability-effect, cognitive-bias, von-restorff-effect]
---

# theme

What a person chooses about how the application looks on this device, as three refs from `useTheme()`. Setting
one is enough: the attribute on `<html>` follows, `ui/tokens.css` answers to it, and the browser keeps it for the
next visit. A single file, `ui/theme.ts`.

| Ref | Values, the usual one first | On `<html>` | Kept as |
|-----|-----------------------------|-------------|---------|
| `theme` | `auto`, `light`, `dark` | `data-theme` | `ui.theme` |
| `density` | `comfortable`, `compact` | `data-density` | `ui.density` |
| `motion` | `system`, `reduced`, `full` | `data-motion` | `ui.motion` |

## When to use it

- Once in the shell; the user menu or the settings page changes it.

## Use something else when

- Another look, with its own type and shapes: [Choosing a look](../patterns/choosing-a-look.md).
- The page on which people choose it: [SettingsPage](../pages/SettingsPage/SettingsPage.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `theme.ts` | to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `theme.test.ts` | tests are not copied and not needed to use it |
| other pieces | one piece per need |

## API

```ts
const { theme, density, motion, dark, set, cycle } = useTheme({
  persist: (appearance) => connection.call(calls.updateMe, {}, appearance),
})
theme.value = 'dark'
```

| Name | What |
|------|------|
| `theme`, `density`, `motion` | refs, the same ones for every caller |
| `dark` | whether it is dark on the screen now, by choice or by the system, also after the system has changed: for a button that says what it changes to |
| `set(theme)`, `cycle()` | the theme, for a button: to one value, or to the next one |
| `atOnce(change)` | runs a `change` of the colours of the whole page without any transition. `useTheme` does it for the theme; for a page that sets `data-theme` itself |
| `persist` | called after a change with `{ theme, density, motion }`, to keep them with the user and not only in this browser; one call after the other, and one for all that changed while one was out, so that the last choice is the last to arrive |

## Motion

Another theme is there in one frame, by choice or by the system: on its way from black to white a word would be black on black.
For that moment `<html>` has `data-still`, and `ui/motion.css` stops every transition.

## Gotchas

- What the project starts with is written on `<html>` in `index.html`: `data-density="compact"`. It holds until somebody chooses.
- The usual value has no attribute, so the system decides: `prefers-color-scheme` and `prefers-reduced-motion`.
- There is one `persist` for the application, the one named last: name it in the shell. A caller without one
  (a settings page) changes nothing about it.
- A choice that differs from the system is set by a script, after the first paint. To have it before, read
  `localStorage` in a script in the head of `index.html` and set the same attributes there.
- Compact makes rows, fields and gaps tighter for a mouse. Touch screens keep their targets.
