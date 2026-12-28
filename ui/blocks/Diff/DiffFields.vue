<script setup lang="ts">
// DiffFields: what changed in a record, field by field: the old value and the new one. What stayed the
// same is one line that opens. A long text shows its words instead of two walls of it.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { diffWords, likeness } from './diff'
import DiffWords from './DiffWords.vue'

export interface DiffField {
  key: string
  label: string
  /** As it is shown: formatted by the page. Empty where there was nothing. */
  before: string | null
  after: string | null
  /** What the change comes to: "+736.00", "2 years longer". */
  change?: string | undefined
}

const props = defineProps<{
  fields: readonly DiffField[]
  /** What the two columns are called: "Order", "Invoice". */
  beforeLabel?: string | undefined
  afterLabel?: string | undefined
  /** The name of the comparison, for assistive technology. */
  label?: string | undefined
}>()

const { t } = useI18n()
const root = useTemplateRef<HTMLElement>('root')
const narrow = ref(false)
const all = ref(false)

/** From this length on a text is compared by its words, in one piece. */
const long = 60
const rows = computed(() => props.fields.map((field) => {
  const [before, after] = [field.before ?? '', field.after ?? '']
  const same = before === after
  const inOne = !same && Math.max(before.length, after.length) > long && likeness(before, after) > 0.3
  return { ...field, before, after, same, words: inOne ? diffWords(before, after) : undefined }
}))
const same = computed(() => rows.value.filter((row) => row.same))
const shown = computed(() => (all.value ? rows.value : rows.value.filter((row) => !row.same)))
const noted = computed(() => rows.value.some((row) => row.change !== undefined))

let observer: ResizeObserver | undefined
onMounted(() => {
  const measure = (): void => { if (root.value?.clientWidth) narrow.value = root.value.clientWidth < 480 }
  observer = new ResizeObserver(measure)
  observer.observe(root.value!)
  measure()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="root" class="ui-diff-fields" :data-narrow="narrow || undefined" :data-noted="noted || undefined">
    <div v-if="shown.length > 0" role="table" class="ui-diff-fields__table" :aria-label="label ?? t('ui.diffSteps')">
      <div role="row" class="ui-diff-fields__row ui-diff-fields__head" :class="{ 'ui-visually-hidden': narrow }">
        <span role="columnheader">{{ t('ui.diffField') }}</span><span role="columnheader">{{ beforeLabel ?? t('ui.diffBefore') }}</span><span role="columnheader">{{ afterLabel ?? t('ui.diffAfter') }}</span><span v-if="noted" role="columnheader">{{ t('ui.diffChange') }}</span>
      </div>
      <div v-for="row in shown" :key="row.key" role="row" class="ui-diff-fields__row" :data-same="row.same || undefined">
        <span role="rowheader" class="ui-diff-fields__label">{{ row.label }}</span>
        <span v-if="row.words" role="cell" aria-colspan="2" class="ui-diff-fields__long" dir="auto"><DiffWords :words="row.words" /></span>
        <template v-else>
          <span role="cell" class="ui-diff-fields__value"><template v-if="row.same">{{ row.before || '–' }}</template><DiffWords v-else-if="row.before" :words="[{ kind: 'removed', text: row.before }]" /><span v-else class="ui-diff-fields__none">{{ t('ui.diffEmpty') }}</span></span>
          <span role="cell" class="ui-diff-fields__value"><template v-if="row.same">{{ narrow ? '' : row.after || '–' }}</template><DiffWords v-else-if="row.after" :words="[{ kind: 'added', text: row.after }]" /><span v-else class="ui-diff-fields__none">{{ t('ui.diffEmpty') }}</span></span>
        </template>
        <span v-if="noted" role="cell" class="ui-diff-fields__change">{{ row.change }}</span>
      </div>
    </div>
    <p v-else class="ui-diff-fields__none">{{ t('ui.diffSame') }}</p>
    <button v-if="same.length > 0 && same.length < rows.length" type="button" class="ui-diff-fields__more" :aria-expanded="all" @click="all = !all">{{ all ? t('ui.diffOnlyChanges') : t('ui.diffFieldsSame', { n: same.length }, same.length) }}</button>
  </div>
</template>

<style scoped>
.ui-diff-fields { min-width: 0; font-size: var(--ui-text-sm); }
.ui-diff-fields__table { display: grid; grid-template-columns: minmax(7rem, max-content) minmax(0, 1fr) minmax(0, 1fr); }
.ui-diff-fields[data-noted] > .ui-diff-fields__table { grid-template-columns: minmax(7rem, max-content) minmax(0, 1fr) minmax(0, 1fr) max-content; }
.ui-diff-fields__row { display: grid; grid-template-columns: subgrid; grid-column: 1 / -1; column-gap: var(--ui-space-5); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.ui-diff-fields__table > .ui-diff-fields__row:last-child { border-block-end: 0; }
.ui-diff-fields__head { color: var(--ui-muted); font-weight: var(--ui-weight-medium); }
.ui-diff-fields__label { color: var(--ui-ink-2); }
.ui-diff-fields__value, .ui-diff-fields__long { min-width: 0; overflow-wrap: anywhere; }
.ui-diff-fields__long { grid-column: span 2; white-space: pre-wrap; }
.ui-diff-fields__change { color: var(--ui-ink-2); text-align: end; }
.ui-diff-fields__head > :nth-child(4) { text-align: end; }
.ui-diff-fields__none { color: var(--ui-muted); }
.ui-diff-fields__row[data-same] { color: var(--ui-muted); }
.ui-diff-fields__row[data-same] > .ui-diff-fields__label { color: inherit; }

/* Narrow: the field over its two values, which follow each other. */
.ui-diff-fields[data-narrow] > .ui-diff-fields__table { display: block; }
.ui-diff-fields[data-narrow] .ui-diff-fields__row:not(.ui-diff-fields__head) { display: flex; flex-wrap: wrap; gap: var(--ui-space-1) var(--ui-space-2); }
.ui-diff-fields[data-narrow] .ui-diff-fields__label { flex: 1 0 100%; color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-diff-fields[data-narrow] .ui-diff-fields__value:empty { display: none; }
.ui-diff-fields[data-narrow] .ui-diff-fields__change { margin-inline-start: auto; }

.ui-diff-fields__more { min-height: var(--ui-control-h); margin: 0; padding: 0; border: 0; background: none; color: var(--ui-muted); font-size: var(--ui-text-sm); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.2em; }
@media (hover: hover) { .ui-diff-fields__more:hover { color: var(--ui-ink); } }
</style>
