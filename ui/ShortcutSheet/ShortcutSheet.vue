<script setup lang="ts">
// ShortcutSheet: every key that works on this page right now, behind "?". It lists what ui/shortcuts.ts
// knows, so it is never out of date, and holds the switch for keys that act on their own (WCAG 2.1.4).
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialog from '../Dialog/Dialog.vue'
import Kbd from '../Kbd/Kbd.vue'
import Switch from '../Switch/Switch.vue'
import { keyName, shortcuts, singleKeys, useShortcuts, worksNow, type Keys, type Shortcut } from '../shortcuts'

const props = defineProps<{
  /** Open in the page flow, as Dialog's. Docs and previews only. */
  inline?: boolean | undefined
}>()
/** Open state: a menu entry opens it, too. */
const open = defineModel<boolean>({ default: false })

const { t } = useI18n()
const id = useId()
const toggle = (): void => { open.value = !open.value }
// "?" is a character and can be turned off; the other one always answers, in a field, too. A preview shows
// them and leaves them to the real one.
useShortcuts(() => t('ui.shortcutsEverywhere'), () => [{ keys: ['?', 'mod+/'], label: t('ui.shortcutsShow'), run: toggle, when: !props.inline }])
useShortcuts(() => t('ui.shortcutsEverywhere'), () => [{ keys: 'mod+/', label: t('ui.shortcutsShow'), run: toggle, when: !props.inline, inFields: true }], { listed: false })

const keysOf = (shortcut: Shortcut): readonly Keys[] => [shortcut.keys].flat() as Keys[]
/** What works everywhere is listed last: the keys of this page are what somebody looks for. */
const groups = computed(() => [...shortcuts.value].sort((a, b) => Number(a.group === t('ui.shortcutsEverywhere')) - Number(b.group === t('ui.shortcutsEverywhere'))))
</script>

<template>
  <Dialog v-model="open" :title="t('ui.shortcuts')" :size="groups.length > 1 ? 'lg' : 'md'" :inline="inline">
    <!-- To read, not to answer: the focus is on the list, where the arrow keys scroll, not on the switch. -->
    <div class="ui-shortcut-sheet" tabindex="-1" :autofocus="!inline">
      <section v-for="({ group, shortcuts: list }, at) in groups" :key="group" class="ui-shortcut-sheet__group" :aria-labelledby="`${id}-${at}`">
        <h3 :id="`${id}-${at}`" class="ui-shortcut-sheet__heading">{{ group }}</h3>
        <dl class="ui-shortcut-sheet__list">
          <div v-for="(shortcut, nth) in list" :key="nth" class="ui-shortcut-sheet__row">
            <dt>{{ shortcut.label }}</dt>
            <dd><template v-for="(keys, one) in keysOf(shortcut)" :key="keys"><span v-if="one > 0" class="ui-shortcut-sheet__or">{{ ` ${t('ui.keyOr')} ` }}</span><span :data-off="!worksNow(keys) || undefined"><Kbd :keys="keys" /><span v-if="!worksNow(keys)" class="ui-visually-hidden">{{ ` ${t('ui.keyOff')}` }}</span></span></template></dd>
          </div>
        </dl>
      </section>
    </div>
    <div class="ui-shortcut-sheet__single">
      <Switch v-model="singleKeys" :label="t('ui.singleKeys')" :aria-describedby="`${id}-hint`" />
      <p :id="`${id}-hint`">{{ t(singleKeys ? 'ui.singleKeysHint' : 'ui.singleKeysOff', { key: keyName('mod', t) }) }}</p>
    </div>
  </Dialog>
</template>

<style scoped>
/* As many columns as fit; a group stays together. Padding, not margin: Safari carries a margin over into the next column. */
.ui-shortcut-sheet { columns: 18rem; column-gap: var(--ui-space-10); margin-inline: calc(-1 * var(--ui-space-2)); padding: var(--ui-space-1) var(--ui-space-2) 0; }
/* It has the focus to be read from its beginning and scrolled by the arrows. No ring: nothing in it can be pressed, and a line around the whole list looks like a chosen box. */
.ui-shortcut-sheet:focus-visible { outline: none; }
.ui-shortcut-sheet__group { break-inside: avoid; padding-block-end: var(--ui-space-5); }
.ui-shortcut-sheet__heading { overflow-wrap: anywhere; margin-block-end: var(--ui-space-1); font-size: var(--ui-text-sm); color: var(--ui-muted); }
.ui-shortcut-sheet__list { margin: 0; }
/* Where a line does not hold both, the keys stand under their words. */
.ui-shortcut-sheet__row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 var(--ui-space-4); min-height: var(--ui-space-8); padding-block: var(--ui-space-1); }
.ui-shortcut-sheet__row dt { min-width: 0; overflow-wrap: anywhere; }
.ui-shortcut-sheet__row dd { min-width: 0; margin-block: 0; margin-inline: auto 0; text-align: end; color: var(--ui-ink-2); }
.ui-shortcut-sheet__or { font-size: var(--ui-text-xs); color: var(--ui-muted); }
/* Turned off: the line under the switch says what the dashes mean. No stroke through them, or a J is a sign nobody knows. */
.ui-shortcut-sheet__row [data-off] { color: var(--ui-muted); }
.ui-shortcut-sheet__row [data-off] :deep(kbd) { border-style: dashed; }
.ui-shortcut-sheet__single { padding-block-start: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-shortcut-sheet__single p { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
