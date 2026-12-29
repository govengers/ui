---
name: Kbd
tier: primitive
group: Actions
line: The keys of a shortcut as caps, with the words of this computer's keyboard
intent: [keyboard key, shortcut hint, key cap, ctrl, cmd, hotkey label, kbd]
uses: [Icon, shortcuts]
livewire: false
status: ready
laws: [jakobs-law, paradox-of-the-active-user]
---

# Kbd

Draws the keys of a shortcut: "Ctrl Enter" here, "Cmd Enter" on a Mac, "Strg Enter" in German. It takes the
notation of [shortcuts](../shortcuts.md), so that a hint and its key are written the same. Whether the key does something now, `when` and `scope`
there, it does not know. The caps have the colour of
the text around them and hold on every ground.

## When to use it

- In a sentence that explains a key.
- With `hint`, after the label of a control of your own that a key does as well.

## Use something else when

- A [Button](../Button/Button.md) or an entry of a [Menu](../Menu/Menu.md): its `keys` draws the hint and names the key for a
  screen reader.
- The list of all keys: [ShortcutSheet](../ShortcutSheet/ShortcutSheet.md).
- Code, a number, a name to copy: [CopyButton](../CopyButton/CopyButton.md), or `<code>`.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Kbd.vue` | to use it: skim; to change it: read | the look |
| [`shortcuts`](../shortcuts.md), the notation | to write `keys` | |

Do not load:

| Skip | Why |
|------|-----|
| `Kbd.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `keys` | `Keys` | required | `'mod+enter'`, `'?'`, `'g i'` |
| `hint` | `boolean` | `false` | beside a control that does the same: not read out, gone while the person has turned such keys off, and not shown where the first pointer is a finger, also on a tablet with a keyboard. A pair (`'g i'`) is read with the label: `aria-keyshortcuts` cannot say it |

It draws a key and does not bind it: that is `useShortcuts`. The key, a control and its hint together:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import Kbd from '@/ui/Kbd/Kbd.vue'
import { ariaKeys, useShortcuts } from '@/ui/shortcuts'

const searching = ref(false) // opens your own search
const find = () => { searching.value = true }
const keys = 'mod+k'
useShortcuts('Invoices', [{ keys, label: 'Find an invoice', run: find }])
</script>
<template>
  <button type="button" class="find" :aria-keyshortcuts="ariaKeys(keys)" @click="find">
    Find an invoice <Kbd :keys="keys" hint />
  </button>
</template>
```

## Gotchas

- With `hint` the control needs `aria-keyshortcuts` (`ariaKeys(keys)`): the caps are silent there, or they
  would become part of its name. A pair is read, for `ariaKeys` answers nothing: a control
  of your own that is named with `aria-label` needs `aria-describedby` on it. [Button](../Button/Button.md) and [Menu](../Menu/Menu.md) do both by themselves.
- One hint per view on the action that is meant, not on every button.
- Words, not signs: the signs for Cmd, Option and Shift are known to few people on Windows and not to all on a
  Mac. Only the arrows are drawn, and named for a screen reader.
