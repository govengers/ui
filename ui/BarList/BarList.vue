<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface BarItem {
  /** What the row is, when names may be alike or change; else its label. */
  key?: string | undefined
  label: string
  /** null: not known. */
  value: number | null
  /** A quiet line under the name: "3 orders". */
  detail?: string | undefined
  /** Where the row leads: the record, or the list with this one as its filter. */
  to?: RouteLocationRaw | undefined
}
</script>

<script setup lang="ts">
// BarList: which are the largest, as rows with a name, a bar, the amount and its share. The bars
// start at a common zero, below it they go the other way; the numbers are text and the bars repeat them.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../Button/Button.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import { percentText, sharesOf } from '../ShareBar/shares'
import { useKeptFocus } from '../focus'
import { formatNumber, formatPercent } from '../format'

const props = withDefaults(defineProps<{
  /** What is ranked, "Customers by country": names the list. */
  label: string
  items: readonly BarItem[]
  format?: ((value: number) => string) | undefined
  /** The whole they are parts of, with what is not listed: brings each one's share. */
  total?: number | undefined
  /** Names the last row, what is left of `total`: "14 other countries". */
  others?: string | undefined
  /** Rules the list off with `total`: "All 84 customers", and where all of it stands. */
  whole?: { label: string; to?: RouteLocationRaw | undefined } | undefined
  /** `given`: they have an order of their own, like age or size. */
  order?: 'value' | 'given' | undefined
  /** The key of the one it is about; the others step back. */
  highlight?: string | undefined
  loading?: boolean | undefined
  /** Rows of the placeholder. */
  rows?: number | undefined
  /** Why the list could not be read; offers to try again. Rows that are there stay. */
  error?: string | undefined
}>(), { order: 'value', rows: 5 })
const emit = defineEmits<{ retry: [] }>()
defineSlots<{ empty?: () => unknown }>()

const { t, locale } = useI18n()
const root = ref<HTMLElement | null>(null)
useKeptFocus(root)
const say = (value: number): string => (props.format ?? (amount => formatNumber(amount, locale.value)))(value)
const percent = (fraction: number): string => formatPercent(fraction, locale.value)

const known = computed(() => props.items.filter((item): item is BarItem & { value: number } => item.value !== null))
/** What the total leaves for those who are not listed, nothing without one; not known where a listed one is not, for it holds that one too. */
const rest = computed(() => {
  const { total } = props
  if (total === undefined) return 0
  const over = known.value.reduce((left, { value }) => left - value, total)
  // 0.3 less 0.1 less 0.2 is a hair under nothing: with it no part would have a share.
  return Math.abs(over) < Math.abs(total) * 1e-9 ? 0 : over
})
const left = computed(() => (known.value.length < props.items.length ? null : rest.value))
/** With what is not listed as the last one: so they are parts of the whole, not of each other. */
const shares = computed(() => (props.total === undefined ? [] : sharesOf([...known.value.map(({ value }) => value), rest.value]).map(share => percentText(share, percent))))
const scale = computed(() => {
  const values = known.value.map(({ value }) => value)
  const low = Math.min(0, ...values)
  return { low, span: Math.max(0, ...values) - low || 1 }
})
const zero = computed(() => (-scale.value.low / scale.value.span) * 100)

const listed = computed(() => {
  const all = props.items.map((item) => {
    const value = item.value ?? 0
    return { ...item, key: item.key ?? item.label, amount: item.value === null ? t('ui.notKnown') : say(item.value), share: shares.value[known.value.indexOf(item as BarItem & { value: number })], from: zero.value + (Math.min(0, value) / scale.value.span) * 100, long: (Math.abs(value) / scale.value.span) * 100 }
  })
  return props.order === 'given' ? all : all.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || 0)
})

// Rows slide when one passes another, not when the list is another one, and not more than the eye follows.
const slides = ref(false)
watch(() => listed.value.map(({ key }) => key), (now, before) => {
  slides.value = now.length <= 10 && now.filter(key => before.includes(key)).length * 2 >= Math.max(now.length, before.length)
})
</script>

<template>
  <div ref="root" class="ui-bar-list" :aria-busy="loading || undefined">
    <div v-if="loading && !error && items.length === 0" class="ui-bar-list__rows">
      <div v-for="row in rows" :key="row" class="ui-bar-list__row">
        <Skeleton class="ui-bar-list__name" :width="`${[6, 9, 7, 5, 8][row % 5]}rem`" />
        <Skeleton class="ui-bar-list__value" width="4rem" />
        <span class="ui-bar-list__bar"><Skeleton shape="rect" height="100%" :width="`${100 / (1 + (row - 1) * 0.6)}%`" /></span>
      </div>
    </div>
    <!-- `role` because Safari drops a list without bullets. -->
    <TransitionGroup v-else-if="items.length > 0" tag="ul" class="ui-bar-list__rows" role="list" :aria-label="label" :data-share="shares.some(Boolean) || undefined" name="ui-list" :css="slides" @leave="(_row, done) => done()" @before-leave="(row) => row.setAttribute('inert', '')">
      <li v-for="item in listed" :key="item.key" class="ui-bar-list__row" :data-link="item.to !== undefined || undefined" :data-meant="highlight === item.key || undefined" :aria-current="highlight === item.key || undefined" :data-quiet="(highlight !== undefined && highlight !== item.key) || undefined">
        <span class="ui-bar-list__name">
          <RouterLink v-if="item.to" :to="item.to">{{ item.label }}</RouterLink><template v-else>{{ item.label }}</template>
          <span v-if="item.detail" class="ui-bar-list__detail">{{ item.detail }}</span>
        </span>
        <span class="ui-bar-list__value" :data-missing="item.value === null || undefined">{{ item.amount }}</span>
        <span v-if="item.share" class="ui-bar-list__share">{{ item.share }}</span>
        <span class="ui-bar-list__bar" :data-both="zero > 0 || undefined" :style="{ '--zero': `${zero}%` }" aria-hidden="true"><span v-if="item.value !== null" :data-below="item.value < 0 || undefined" :data-none="item.value === 0 || undefined" :style="{ '--from': `${item.from}%`, '--long': `${item.long}%` }" /></span>
      </li>
      <li v-if="others && rest > 0" key=" others" class="ui-bar-list__row" data-others>
        <span class="ui-bar-list__name">{{ others }}</span>
        <span class="ui-bar-list__value">{{ left === null ? t('ui.notKnown') : say(left) }}</span>
        <span v-if="left !== null && shares.at(-1)" class="ui-bar-list__share">{{ shares.at(-1) }}</span>
      </li>
      <li v-if="whole && total !== undefined" key=" whole" class="ui-bar-list__row" data-whole :data-link="whole.to !== undefined || undefined">
        <span class="ui-bar-list__name"><RouterLink v-if="whole.to" :to="whole.to">{{ whole.label }}</RouterLink><template v-else>{{ whole.label }}</template></span>
        <span class="ui-bar-list__value">{{ say(total) }}</span>
        <span v-if="shares.some(Boolean)" class="ui-bar-list__share">{{ percent(1) }}</span>
      </li>
    </TransitionGroup>
    <p v-else-if="!error" class="ui-bar-list__instead"><slot name="empty">{{ t('ui.chartEmpty') }}</slot></p>
    <p v-if="error" class="ui-bar-list__instead ui-bar-list__failed" role="status">{{ error }} <Button size="sm" data-action="retry" :aria-label="`${t('ui.retry')}: ${label}`" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></p>
  </div>
</template>

<style scoped src="./BarList.css"></style>
