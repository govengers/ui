<script setup lang="ts">
// Kbd: the keys of a shortcut, drawn as caps with the words of this computer's keyboard. It reads the
// same notation as ui/shortcuts.ts. The caps take the text colour of what they stand on, so that they
// hold on a primary button as well as on a page.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import { keyName, pressesOf, worksNow, type Keys } from '../shortcuts'

const props = defineProps<{
  keys: Keys
  /** Beside the label of a control that does the same: not read out (give the control `aria-keyshortcuts`; two keys after each other cannot stand there and are read with the label), and gone where there is no keyboard or the person turned such keys off. */
  hint?: boolean | undefined
}>()

const { t } = useI18n()
const arrows: Readonly<Record<string, IconName>> = { arrowup: 'arrow-up', arrowdown: 'arrow-down', arrowleft: 'arrow-left', arrowright: 'arrow-right' }
const presses = computed(() => pressesOf(props.keys).map(({ modifiers, key }) => [...modifiers, key].map((name) => ({ icon: arrows[name], text: keyName(name, t) }))))
</script>

<template>
  <span v-if="!hint || worksNow(keys)" class="ui-kbd" :dir="presses.length === 1 ? 'ltr' : undefined" :data-hint="hint || undefined" :aria-hidden="(hint && presses.length === 1) || undefined">
    <template v-for="(caps, at) in presses" :key="at">
      <span v-if="at > 0" class="ui-kbd__then">{{ ` ${t('ui.keyThen')} ` }}</span>
      <template v-for="(cap, nth) in caps" :key="nth">
        {{ nth > 0 ? ' ' : '' }}<kbd class="ui-kbd__cap"><template v-if="cap.icon"><Icon :name="cap.icon" size="sm" /><span class="ui-visually-hidden">{{ cap.text }}</span></template><template v-else>{{ cap.text }}</template></kbd>
      </template>
    </template>
  </span>
</template>

<style scoped>
/* Ctrl stands before its letter also where the text runs from right to left. */
.ui-kbd { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.2em; max-width: 100%; white-space: nowrap; font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); }
.ui-kbd__cap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--ui-space-5);
  height: var(--ui-space-5);
  padding-inline: 0.35em;
  border: var(--ui-border-width) solid color-mix(in srgb, currentColor 32%, transparent);
  border-radius: min(var(--ui-radius-sm), 0.35em);
  font: inherit;
  line-height: 1;
}
/* A key keeps its arrow, whichever way one reads. Text in every cap, also beside an icon: the caps stand on the line of the words around them. */
.ui-kbd__cap::before { content: "\200b"; width: 0; }
.ui-kbd__cap:has(svg) { padding-inline: 0; }
.ui-kbd__cap :deep(svg) { width: 1.2em; height: 1.2em; rotate: none; }
.ui-kbd__then { padding-inline: 0.2em; font-weight: var(--ui-weight-normal); }
/* A phone has no such keys; a tablet with a keyboard counts as a phone here, and loses only the hint. */
@media (hover: none) and (pointer: coarse) {
  .ui-kbd[data-hint] { display: none; }
}
</style>
