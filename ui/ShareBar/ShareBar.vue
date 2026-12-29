<script lang="ts">
export interface SharePart {
  key: string
  label: string
  /** null: not known. Below zero it is written and not drawn. */
  value: number | null
  /** A second, quiet line: "9 invoices". */
  detail?: string | undefined
  /** 1 to 6 are the chart colours, in order when left out; a state only where it means that state. */
  tone?: 1 | 2 | 3 | 4 | 5 | 6 | 'success' | 'warning' | 'danger' | 'info' | 'neutral' | undefined
}
</script>

<script setup lang="ts">
// ShareBar: one whole divided into its parts, to scale, with every amount as text below it in the
// same order. With v-model a part is a filter: pressing it chooses it, a second press lets go. The
// bar is then made of labels: a press on one is a press on its button, and nothing in it is a stop.
// A part that is not known stands in the bar, dashed and without a length of its own, and a choice of a part
// that is not there is none.
import { computed, ref, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import { useKeptFocus } from '../focus'
import { formatNumber, formatPercent } from '../format'
import { percentText, sharesOf } from './shares'

const props = withDefaults(defineProps<{
  /** What is divided, "Open invoices": names the list, and the sum with `total`. */
  label: string
  /** In the order they are drawn; six at most, the rest is one "Other". */
  parts: readonly SharePart[]
  format?: ((value: number) => string) | undefined
  /** Writes the label and the sum of the parts over the bar. */
  total?: boolean | undefined
  /** The parts are steps of one scale (age, size): one colour, stronger with each step. */
  ordered?: boolean | undefined
  /** The key of the chosen part, `null` for none. Leave it out and nothing can be pressed; not with `show="bar"`. */
  modelValue?: string | null | undefined
  /** `bar`: a thin bar alone, for a row that has the numbers beside it. */
  show?: 'all' | 'bar' | undefined
  loading?: boolean | undefined
  /** Why the parts could not be read; offers to try again. Parts that are there stay. */
  error?: string | undefined
}>(), { modelValue: undefined, show: 'all' })
const emit = defineEmits<{ 'update:modelValue': [key: string | null]; retry: [] }>()
defineSlots<{ empty?: () => unknown }>()

const { t, locale } = useI18n()
const id = useId()
const root = useTemplateRef<HTMLElement>('root')
useKeptFocus(root)
const say = (value: number): string => (props.format ?? (amount => formatNumber(amount, locale.value)))(value)
/** A NaN, from a division by nothing, is not known either. */
const known = computed(() => props.parts.map(part => ({ ...part, value: Number.isFinite(part.value) ? part.value : null })))
const rows = computed(() => {
  const shares = sharesOf(known.value.map(part => part.value))
  return known.value.map((part, index) => {
    const share = shares[index]!
    const amount = part.value === null ? t('ui.notKnown') : say(part.value)
    const percent = percentText(share, fraction => formatPercent(fraction, locale.value))
    const note = (part.value ?? 0) < 0 ? t('ui.shareNotDrawn') : undefined
    return { ...part, tone: part.tone ?? (index < 6 ? index + 1 : 'neutral'), step: props.ordered && part.tone === undefined ? (index + 1) / props.parts.length : undefined, width: share.width, amount, percent, note, sentence: `${part.label}: ${[amount, percent, part.detail, note].filter(Boolean).join(', ')}` }
  })
})
const something = computed(() => rows.value.some(({ width }) => width > 0))
const unknown = computed(() => known.value.filter(({ value }) => value === null).length)
const chosen = computed(() => rows.value.find(({ key }) => key === props.modelValue)?.key)
const everything = computed(() => (rows.value.length === 0 ? t('ui.chartEmpty') : rows.value.map(({ sentence }) => sentence).join('; ')))
/** With a part that is not known there is no sum. */
const sum = computed(() => (known.value.some(({ value }) => value === null) ? undefined : known.value.reduce((all, { value }) => all + value!, 0)))
const selectable = computed(() => props.modelValue !== undefined && props.show === 'all')

/** The part under the pointer, in the bar or in the list: both show it. */
const under = ref<string>()
const list = useTemplateRef<HTMLElement>('list')
const buttons = (): HTMLButtonElement[] => [...list.value!.querySelectorAll('button')]
const choose = (key: string): void => emit('update:modelValue', props.modelValue === key ? null : key)
function onKey(event: KeyboardEvent): void {
  const all = buttons()
  const index = all.indexOf(event.target as HTMLButtonElement)
  const ahead = getComputedStyle(list.value!).direction === 'rtl' ? -1 : 1
  const next = { ArrowRight: index + ahead, ArrowLeft: index - ahead, Home: 0, End: all.length - 1 }[event.key]
  if (index < 0 || next === undefined || !all[next]) return
  event.preventDefault()
  all[next].focus()
}
</script>

<template>
  <div ref="root" class="ui-share-bar" :data-show="show" :data-state="loading && parts.length > 0 ? 'refreshing' : undefined" :aria-busy="loading || undefined">
    <div v-if="error && parts.length === 0" class="ui-share-bar__instead" role="alert">{{ error }} <Button size="sm" data-action="retry" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></div>
    <div v-else-if="loading && parts.length === 0" class="ui-share-bar__waiting">
      <Skeleton v-if="total && show === 'all'" width="14rem" />
      <Skeleton shape="rect" height="1rem" />
      <div v-if="show === 'all'"><Skeleton v-for="part in 3" :key="part" :lines="2" /></div>
    </div>
    <p v-else-if="show === 'all' && parts.length === 0" class="ui-share-bar__instead"><slot name="empty">{{ t('ui.chartEmpty') }}</slot></p>
    <template v-else>
      <p v-if="total && show === 'all'" class="ui-share-bar__total">{{ label }} <strong :data-missing="sum === undefined || undefined"><bdi>{{ sum === undefined ? t('ui.notKnown') : say(sum) }}</bdi></strong></p>
      <div class="ui-share-bar__bar" :data-empty="!something || undefined" :role="show === 'bar' ? 'img' : undefined" :aria-label="show === 'bar' ? `${label}: ${everything}` : undefined" :style="{ '--unknown': unknown }" :aria-hidden="show === 'all' || undefined">
        <!-- A part of nothing stays, without a width: when its last amount goes it closes, and does not vanish. -->
        <component
          :is="selectable ? 'label' : 'span'" v-for="(row, index) in rows" :key="row.key" class="ui-share-bar__part" :for="selectable ? `${id}-${index}` : undefined" :data-nth="(index % 6) + 1"
          :data-none="(row.value !== null && row.width === 0) || undefined" :data-unknown="row.value === null || undefined"
          :data-tone="row.step ? undefined : row.tone" :data-step="row.step ? '' : undefined" :data-off="chosen !== undefined ? chosen !== row.key || undefined : under !== undefined && under !== row.key ? 'under' : undefined" :style="{ flexGrow: row.width, '--step': row.step }"
          @pointerenter="under = row.key" @pointerleave="under = undefined"
        />
        <Tooltip v-if="show === 'bar'" kind="label" :text="everything" />
      </div>
      <!-- `role` because Safari drops a list without bullets. -->
      <ul v-if="show === 'all'" ref="list" class="ui-share-bar__list" role="list" :aria-label="label" @keydown="onKey">
        <li v-for="(row, index) in rows" :key="row.key">
          <component
            :is="selectable ? 'button' : 'div'" :id="selectable ? `${id}-${index}` : undefined" class="ui-share-bar__item" :type="selectable ? 'button' : undefined" :aria-pressed="selectable ? modelValue === row.key : undefined" :aria-label="selectable ? row.sentence : undefined"
            @pointerenter="under = row.key" @pointerleave="under = undefined" v-on="selectable ? { click: () => choose(row.key) } : {}"
          >
            <span class="ui-share-bar__key" :data-nth="(index % 6) + 1" :data-tone="row.step ? undefined : row.tone" :data-step="row.step ? '' : undefined" :data-none="(row.value !== null && row.width === 0) || undefined" :data-unknown="row.value === null || undefined" :style="{ '--step': row.step }" aria-hidden="true" />
            <span class="ui-share-bar__name">{{ row.label }}</span>
            <span class="ui-share-bar__amount" :data-missing="row.value === null || undefined"><bdi>{{ row.amount }}</bdi><template v-if="row.percent">&nbsp;<bdi class="ui-share-bar__percent">{{ row.percent }}</bdi></template></span>
            <span v-if="row.detail || row.note" class="ui-share-bar__detail">{{ [row.detail, row.note].filter(Boolean).join(', ') }}</span>
          </component>
        </li>
      </ul>
      <p v-if="error && show === 'all'" class="ui-share-bar__failed" role="alert">{{ error }} <Button size="sm" variant="ghost" data-action="retry" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></p>
    </template>
  </div>
</template>

<style scoped src="./ShareBar.css"></style>
