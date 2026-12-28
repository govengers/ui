---
name: ShortcutSheet
tier: primitive
group: Overlays
line: Every key that works on this page, behind the question mark, with the switch for keys that act on their own
intent: [keyboard shortcuts dialog, shortcut list, cheat sheet, help, question mark, wcag 2.1.4, turn off single keys]
uses: [Dialog, Kbd, Switch, shortcuts]
livewire: false
status: ready
laws: [paradox-of-the-active-user, law-of-common-region]
---

# ShortcutSheet

A dialog with all keys of the page people are on, grouped as their pieces registered them. It reads
[shortcuts](../shortcuts.md): there is nothing to keep up to date. Below stands the switch that turns letters
and signs on their own off.

## When to use it

- Once in every application that uses `useShortcuts`, in the frame around the pages.

## Use something else when

- One key beside its button: [Kbd](../Kbd/Kbd.md).
- Finding and running an action by its name: [CommandPalette](../blocks/CommandPalette/CommandPalette.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ShortcutSheet.vue` | only to change it | layout and order |

Do not load:

| Skip | Why |
|------|-----|
| `ShortcutSheet.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state (`v-model`): a menu entry can open it |
| `inline` | `boolean` | `false` | stands open in the page, for docs and previews |

```vue
<ShortcutSheet v-model="keysOpen" />
```

## Keys

- `?` opens and closes it. `?` is a character and can be turned off; Ctrl or Cmd and `/` always work.

## Gotchas

- The groups stand in the order of the page; a group named `t('ui.shortcutsEverywhere')` comes last. Give the
  keys of the frame that name.
- Keys that are turned off stay in the list, pale and marked for a screen reader, so that the switch shows what
  it does.
- On a phone nobody finds it by key: leave its menu entry out where there is no keyboard, or keep it for tablets.
