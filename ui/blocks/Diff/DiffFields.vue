<script setup lang="ts">
// DiffFields: where two records differ, field by field: the one value and the other. What is the same is
// one line that opens. In a long text the words that are other ones are marked. No colour says which of the
// two is right: only the page knows, and says so with the `tone` of a difference.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { diffWords, likeness } from './diff'
import DiffWords from './DiffWords.vue'

export type DiffField = {
  key: string
  label: string
  /** As it is shown: formatted by the page. Empty where there was nothing. */
  before: string | null
  after: string | null
} & ({
  /** What the difference comes to: "+735.28", "2 years longer". A field that has one differs, also where both values are rounded to the same. */
  change: string
  /** What the page thinks of it: over the tolerance, in our favour. The words of `change` say it, too. */
  tone?: 'danger' | 'warning' | 'success' | undefined
} | { change?: undefined; tone?: undefined })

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

/** From this length on a text shows which of its words are other ones. */
const long = 60
const rows = computed(() => props.fields.map((field) => {
  // Blank is nothing, however it is written: two kinds of nothing are no difference.
  const [before, after] = [field.before, field.after].map((value) => (value?.trim() ? value : '')) as [string, string]
  const same = before === after && !field.change && !field.tone
  const byWord = before !== after && Math.max(before.length, after.length) > long && likeness(before, after) > 0.3
  const words = byWord ? diffWords(before, after) : undefined
  return { ...field, same, sides: [{ value: before, words: words?.filter(({ kind }) => kind !== 'added') }, { value: after, words: words?.filter(({ kind }) => kind !== 'removed') }] }
}))
const same = computed(() => rows.value.filter((row) => row.same))
const shown = computed(() => (all.value ? rows.value : rows.value.filter((row) => !row.same)))
const noted = computed(() => shown.value.some((row) => row.change !== undefined))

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
    <p v-if="rows.length === 0" class="ui-diff-fields__none">{{ t('ui.diffNoFields') }}</p>
    <div v-if="shown.length > 0" role="table" class="ui-diff-fields__table" :aria-label="label ?? t('ui.diffSteps')">
      <div role="row" class="ui-diff-fields__row ui-diff-fields__head">
        <span role="columnheader" class="ui-diff-fields__label"><span :class="{ 'ui-visually-hidden': narrow }">{{ t('ui.diffField') }}</span></span>
        <span role="columnheader">{{ beforeLabel ?? t('ui.diffBefore') }}</span>
        <span role="columnheader">{{ afterLabel ?? t('ui.diffAfter') }}</span>
        <span v-if="noted" role="columnheader" class="ui-diff-fields__change"><span :class="{ 'ui-visually-hidden': narrow }">{{ t('ui.diffChange') }}</span></span>
      </div>
      <div v-for="row in shown" :key="row.key" role="row" class="ui-diff-fields__row" :data-same="row.same || undefined">
        <span role="rowheader" class="ui-diff-fields__label">{{ row.label }}</span>
        <span v-for="({ value, words }, side) in row.sides" :key="side" role="cell" class="ui-diff-fields__value" dir="auto"><DiffWords v-if="words" :words="words" /><template v-else-if="value">{{ value }}</template><span v-else class="ui-diff-fields__none">{{ t('ui.diffEmpty') }}</span></span>
        <span v-if="noted" role="cell" class="ui-diff-fields__change" :data-tone="row.tone">{{ row.change }}</span>
      </div>
    </div>
    <button v-if="same.length > 0" type="button" class="ui-diff-fields__more" :aria-expanded="all" @click="all = !all">{{ all ? t('ui.diffHideSame') : t(same.length === rows.length ? 'ui.diffFieldsAll' : 'ui.diffFieldsSame', { n: same.length }, same.length) }}</button>
  </div>
</template>

<style scoped>
/* Wider than this the eye loses the row between a value and its difference. */
.ui-diff-fields { --_out: var(--ui-muted); --_in: var(--ui-ink-2); min-width: 0; max-width: 60rem; font-size: var(--ui-text-sm); }
.ui-diff-fields__table { display: grid; grid-template-columns: minmax(7rem, max-content) minmax(0, 1fr) minmax(0, 1fr); }
.ui-diff-fields[data-noted] > .ui-diff-fields__table { grid-template-columns: minmax(7rem, max-content) minmax(0, 1fr) minmax(0, 1fr) fit-content(14rem); }
.ui-diff-fields__row { display: grid; grid-template-columns: subgrid; grid-column: 1 / -1; column-gap: var(--ui-space-5); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.ui-diff-fields__table > .ui-diff-fields__row:last-child { border-block-end: 0; }
.ui-diff-fields__label { color: var(--ui-ink-2); }
.ui-diff-fields__value { min-width: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.ui-diff-fields__change { min-width: 0; color: var(--ui-ink-2); overflow-wrap: anywhere; text-align: end; text-wrap: pretty; }
.ui-diff-fields__change[data-tone] { font-weight: var(--ui-weight-medium); }
.ui-diff-fields__change[data-tone="danger"] { color: var(--ui-danger); }
.ui-diff-fields__change[data-tone="warning"] { color: var(--ui-warning-ink); }
.ui-diff-fields__change[data-tone="success"] { color: var(--ui-success-ink); }
.ui-diff-fields__none { color: var(--ui-muted); }
.ui-diff-fields__head, .ui-diff-fields__head > * { color: var(--ui-muted); font-weight: var(--ui-weight-medium); }
.ui-diff-fields__row[data-same], .ui-diff-fields__row[data-same] > .ui-diff-fields__label { color: var(--ui-muted); }

/* Narrow: the field and what its difference comes to over the two values, which keep their columns. */
.ui-diff-fields[data-narrow] > .ui-diff-fields__table { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.ui-diff-fields[data-narrow] .ui-diff-fields__row { gap: var(--ui-space-1) var(--ui-space-4); }
.ui-diff-fields[data-narrow] .ui-diff-fields__label { grid-row: 1; grid-column: 1; }
.ui-diff-fields[data-narrow] .ui-diff-fields__change { grid-row: 1; grid-column: 2; }
.ui-diff-fields[data-narrow]:not([data-noted]) .ui-diff-fields__label { grid-column: 1 / -1; }
.ui-diff-fields[data-narrow] .ui-diff-fields__value { grid-row: 2; }
.ui-diff-fields[data-narrow] .ui-diff-fields__head { row-gap: 0; }

.ui-diff-fields__more { min-height: var(--ui-control-h); margin: 0; padding: 0; border: 0; background: none; color: var(--ui-muted); font-size: var(--ui-text-sm); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.2em; }
@media (hover: hover) { .ui-diff-fields__more:hover { color: var(--ui-ink); } }
</style>
