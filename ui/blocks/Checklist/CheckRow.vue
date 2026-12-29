<script setup lang="ts">
// CheckRow: one line of a Checklist: its state as a shape, what it is about, and the way to settle it.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Checkbox from '../../Checkbox/Checkbox.vue'
import Icon from '../../Icon/Icon.vue'
import { signs, words, type Check } from './checklist'

const props = defineProps<{
  check: Check
  /** The page sent the person here: it stands in the way. */
  sent?: boolean | undefined
}>()
const emit = defineEmits<{ settle: []; tick: [done: boolean]; left: [] }>()
defineSlots<{ detail?: () => unknown; end?: () => unknown }>()
const { t } = useI18n()

/** A Button that goes while it has the focus hands it to its line. */
const row = ref<HTMLElement | null>(null)
/** A check that had a second line keeps its room when a state comes without one: nothing below goes up under the pointer. */
const two = ref(false)
watch(() => props.check.text, (text) => { if (text) two.value = true }, { immediate: true })
const acts = computed(() => props.check.action !== undefined && props.check.state !== 'done' && props.check.state !== 'skipped')
watch(acts, async (now) => {
  if (now || !row.value?.contains(document.activeElement)) return
  await nextTick()
  row.value.focus({ preventScroll: true })
})
</script>

<template>
  <li ref="row" class="ui-check" :data-state="check.state" :data-check="check.key" :data-sent="sent || undefined" tabindex="-1" @focusout="$emit('left')">
    <Checkbox v-if="check.manual" class="ui-check__box" :name="check.key" :label="check.label" :description="check.text" :model-value="check.state === 'done'" :error="sent && check.state !== 'done' ? t('ui.fieldTick') : undefined" @update:model-value="$emit('tick', $event === true)" />
    <div v-if="check.manual && $slots.detail" class="ui-check__more"><slot name="detail" /></div>
    <template v-if="!check.manual">
      <span class="ui-check__sign ui-swap"><Transition name="ui-swap"><Icon :key="check.state" :name="signs[check.state]" :label="t(words[check.state])" :busy="check.state === 'running'" /></Transition></span>
      <div class="ui-check__words">
        <p class="ui-check__label">{{ check.label }}</p>
        <p v-if="two" class="ui-check__text">{{ check.text }}</p>
        <slot name="detail" />
      </div>
      <Button v-if="acts" class="ui-check__action" size="sm" :to="check.to" @click="check.to === undefined && emit('settle')">{{ check.action }}</Button>
      <div v-else-if="$slots.end" class="ui-check__end"><slot name="end" /></div>
    </template>
  </li>
</template>

<style scoped>
.ui-check { display: grid; grid-template-columns: 1.25rem minmax(0, 1fr) auto; align-items: start; gap: var(--ui-space-1) var(--ui-space-3); border-radius: var(--ui-radius-control); }
/* Sent here by the page one sees it also after a press of the mouse. Around the Button, too, which is higher than its line. */
.ui-check[data-sent]:focus { outline: 2px solid var(--ui-focus); outline-offset: var(--ui-space-2); }
/* Its words on the line of the others; what it is hit by reaches into the gaps. */
.ui-check__box { grid-column: 1 / -1; margin-block: calc((1lh - var(--ui-control-h)) / 2); }
/* A finger hits one box, not the next: the areas of two in a row meet in the middle of the gap. */
@media (pointer: coarse) { .ui-check__box { margin-block: calc(var(--ui-space-3) / -2); } }
.ui-check__more { grid-column: 2 / -1; min-width: 0; }
.ui-check__sign { height: 1lh; color: var(--ui-border-strong); }
.ui-check__words { min-width: 0; }
.ui-check__label { color: var(--ui-ink); transition: color var(--ui-duration) var(--ui-ease); }
.ui-check__text { min-height: 1lh; color: var(--ui-muted); font-variant-numeric: tabular-nums; }
/* As high as a Button of its size, on the first line of the words, which is higher than its own. */
.ui-check__action { margin-block: calc((var(--ui-text-sm) * var(--ui-leading) - var(--ui-control-h-sm)) / 2); }
/* Nor does it hit the next Button: a row is as high as a finger, and the words stand on the line of its own. */
@media (pointer: coarse) {
  .ui-check__action { margin-block: calc(var(--ui-space-3) / -2); }
  .ui-check:has(> .ui-check__action) > :is(.ui-check__sign, .ui-check__words) { margin-block-start: calc((var(--ui-control-h-sm) - var(--ui-space-3) - 1lh) / 2); }
}
/* Whatever its height, in the middle of the first line; for a finger the lines stand further apart instead of two targets meeting. */
.ui-check__end { display: flex; align-items: center; block-size: 1lh; }
@media (pointer: coarse) { .ui-check:has(> .ui-check__end) { min-block-size: calc(var(--ui-touch-min) - var(--ui-space-3)); align-items: center; } }

.ui-check:is([data-state="failed"], [data-state="warning"], [data-state="running"]) .ui-check__label { font-weight: var(--ui-weight-medium); }
.ui-check[data-state="failed"] .ui-check__sign { color: var(--ui-danger); }
.ui-check[data-state="warning"] .ui-check__sign { color: var(--ui-warning-ink); }
.ui-check[data-state="running"] .ui-check__sign { color: var(--ui-ink); }
.ui-check[data-state="done"] .ui-check__sign { color: var(--ui-success-ink); }
.ui-check:is([data-state="done"], [data-state="skipped"]) .ui-check__label { color: var(--ui-ink-2); }
.ui-check[data-state="skipped"] .ui-check__label { text-decoration: line-through; }

/* No room beside the words: the way to settle it comes under them. */
@container (max-width: 24rem) {
  .ui-check__action { grid-column: 2; justify-self: start; margin-block: var(--ui-space-1) 0; }
  .ui-check:has(> .ui-check__action) > :is(.ui-check__sign, .ui-check__words) { margin-block-start: 0; }
}
</style>
