<script setup lang="ts">
// ComposerList: what stands behind a sign in the text (@, #, /). The focus stays in the text field,
// which names the active option; the panel hangs over the composer, so the words being written stay
// in sight, and under it where the page ends above it.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import { highlight } from '../../listbox'
import { follow, screenEdge } from '../../place'
import type { ComposerOption } from './composer'

const props = defineProps<{ id: string; label: string; options: readonly ComposerOption[]; active: number; query: string; more: number; /** It still shows what fitted the letters before the last one. */ late: boolean; anchor: HTMLElement | null }>()
const emit = defineEmits<{ choose: [option: ComposerOption]; close: [] }>()

const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
let leave = () => {}
onMounted(() => {
  if (!panel.value) return
  panel.value.showPopover()
  // Once: it does not change sides while one types.
  const above = props.anchor?.getBoundingClientRect().top ?? 0
  const placement = above > panel.value.offsetHeight + 2 * screenEdge || above > window.innerHeight / 2 ? 'top' : 'bottom'
  leave = follow(() => props.anchor, panel.value, () => ({ placement, align: 'start', gap: 6 }), () => emit('close'))
})
onBeforeUnmount(() => leave())
watch(() => props.active, async () => {
  await nextTick()
  panel.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
})
</script>

<template>
  <ul :id="id" ref="panel" popover="manual" role="listbox" class="ui-composer-list ui-panel" :aria-label="label" :aria-busy="late || undefined">
    <li v-for="(option, index) in options" :id="`${id}-${index}`" :key="option.value" role="option" class="ui-composer-list__option" :aria-selected="index === active" @mousedown.prevent @click="emit('choose', option)">
      <Icon v-if="option.icon" :name="option.icon" size="sm" />
      <span class="ui-composer-list__label"><template v-for="(run, at) in highlight(option.label, query)" :key="at"><b v-if="run.match">{{ run.text }}</b><template v-else>{{ run.text }}</template></template></span>
      <span v-if="option.hint" class="ui-composer-list__hint">{{ option.hint }}</span>
    </li>
    <li v-if="more > 0" role="presentation" class="ui-composer-list__more">{{ t('ui.composerNarrow', { n: more }, more) }}</li>
  </ul>
</template>

<style scoped>
.ui-composer-list { inset: auto; width: max-content; min-width: min(18rem, calc(100vw - 2 * var(--ui-space-2))); max-width: min(28rem, calc(100vw - 2 * var(--ui-space-2))); margin: 0; padding: var(--ui-space-1); overflow: auto; border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); background: var(--ui-raised); color: var(--ui-ink); box-shadow: var(--ui-shadow-md); list-style: none; }
.ui-composer-list__option { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); padding: var(--ui-space-1) var(--ui-space-2); border-radius: max(var(--ui-radius-sm), calc(var(--ui-radius-card) - var(--ui-space-1) - var(--ui-border-width))); font-size: var(--ui-text-sm); cursor: pointer; }
.ui-composer-list__option > .ui-icon { color: var(--ui-muted); }
.ui-composer-list__label { min-width: 0; overflow-wrap: anywhere; }
.ui-composer-list__label > b { font-weight: var(--ui-weight-semibold); }
.ui-composer-list__hint { flex: 1; min-width: 0; overflow: hidden; color: var(--ui-muted); font-size: var(--ui-text-xs); text-align: end; text-overflow: ellipsis; white-space: nowrap; }
.ui-composer-list__more { padding: var(--ui-space-1) var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-composer-list__option[aria-selected="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
/* What fits by now is on its way: nothing here can be chosen with the keys. */
.ui-composer-list[aria-busy="true"] > .ui-composer-list__option[aria-selected="true"] { background: none; color: inherit; }
/* A phone: what a name stands for is read in full, under it. */
@media (width < 30rem) {
  .ui-composer-list__option { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 var(--ui-space-2); }
  .ui-composer-list__option > .ui-composer-list__label:first-child, .ui-composer-list__label:first-child ~ .ui-composer-list__hint { grid-column: 1 / -1; }
  .ui-composer-list__hint { grid-column: 2; text-align: start; text-overflow: clip; overflow-wrap: anywhere; white-space: normal; }
}
@media (hover: hover) {
  .ui-composer-list__option:hover:not([aria-selected="true"]) { background: var(--ui-surface-2); }
}
@media (forced-colors: active) {
  .ui-composer-list__option[aria-selected="true"] { outline: 2px solid Highlight; outline-offset: -2px; }
}
@media (pointer: coarse) {
  .ui-composer-list__option { min-height: var(--ui-touch-min); }
}
</style>
