---
name: ShortcutSheet
tier: primitive
group: Overlays
line: Every key that works on this page, behind the question mark
intent: [keyboard shortcuts dialog, shortcut list, cheat sheet, help, question mark, wcag 2.1.4, turn off single keys]
uses: [Dialog, Kbd, Switch, shortcuts]
livewire: false
status: ready
laws: [paradox-of-the-active-user, law-of-common-region]
---

# ShortcutSheet

A dialog with all keys of the page people are on, grouped as their pieces registered them. It is there to learn them: also
those that wait for something, like Undo before anything was done. It reads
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

## Example

```vue
<script setup lang="ts">
import { ref } from 'vue'
import Button from '@/ui/Button/Button.vue'
import ShortcutSheet from '@/ui/ShortcutSheet/ShortcutSheet.vue'
import { useShortcuts } from '@/ui/shortcuts'

const keysOpen = ref(false)
const drafts = ref(0)
// Every page registers its own; the sheet lists what is registered now.
useShortcuts('Invoices', [{ keys: 'c', label: 'New invoice', run: () => { drafts.value += 1 } }])
</script>

<template>
  <Button @click="keysOpen = true">Keyboard shortcuts</Button>
  <p role="status">{{ drafts }} drafts</p>
  <!-- Once, in src/App.vue. -->
  <ShortcutSheet v-model="keysOpen" />
</template>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state (`v-model`): a menu entry can open it |
| `inline` | `boolean` | `false` | stands open in the page, for docs and previews: no X, and its keys do nothing. The switch in it is the real one |

## Keys

- `?` opens and closes it. `?` is a character: it does nothing in a field and can be turned off. Ctrl or Cmd and `/`
  work on the page, in a field, too, unless a piece took them for itself. Under an open dialog both are silent, like the other keys of the page.

## Gotchas

- The groups stand in the order of the page; a group named `t('ui.shortcutsEverywhere')` comes last. Give the
  keys of the frame that name.
- Keys that are turned off stay in the list, in a dashed frame and marked for a screen reader, so that the switch shows what
  it does.
- A command whose `when` is false right now stays in the list: this is what one can learn, not what is possible this second.
- On a phone nobody finds it by key: leave its menu entry out where there is no keyboard, or keep it for tablets.
