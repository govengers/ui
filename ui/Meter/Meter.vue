<script setup lang="ts">
// Meter: an amount against its limit as a bar, with the numbers as text. What goes beyond the limit
// stands behind a line, what would change is hatched, and a tick under the bar marks a value to
// compare with. A limit that is not set and a value that is not known are said, never drawn as zero.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import { formatNumber } from '../format'
import { draw, placesOf, type Place } from './meter'

const props = withDefaults(defineProps<{
  /** What is measured, "Assembly, week 3". */
  label: string
  /** null: not known. */
  value: number | null
  /** null: there is none. */
  limit: number | null
  format?: ((value: number) => string) | undefined
  /** Written once behind the numbers: "2.8 of 4.8 h". A function where the word changes with its number: "1 day", "2 days"; `of` behind "of", where some languages have another case. */
  unit?: string | ((amount: number, of: boolean) => string) | undefined
  /** The value after what the person is about to do. */
  preview?: number | undefined
  /** A value to compare with; its label says it in full, "Even pace today: 49". */
  mark?: { value: number; label: string } | undefined
  /** From this share of the limit on, 0 to 1, the bar turns to the warning colour. */
  warnAt?: number | undefined
  /** The limit is something to reach: beyond it is fine. */
  target?: boolean | undefined
  /** Where the drawing ends, in limits. The same for all meters of a column, so that their limits stand under each other; a bar with more than that runs on over its end. */
  reach?: number | undefined
  /** Says what is left until the limit, "11.5 h left", where it says else only what is over. */
  remaining?: boolean | undefined
  /** `numbers`: without the label, beside the bar in a column of their own. `bar`: the bar alone. The label is read out in all three. */
  show?: 'all' | 'numbers' | 'bar' | undefined
  size?: 'sm' | 'md' | undefined
  /** A sentence under the bar. */
  note?: string | undefined
  /** Why there is no value, in place of "Not known yet". */
  missing?: string | undefined
  loading?: boolean | undefined
}>(), { show: 'all', size: 'md' })

const { t, locale } = useI18n()
const say = (amount: number): string => (props.format ?? (value => formatNumber(value, locale.value)))(amount)
const withUnit = (amount: number, of = false): string => {
  const unit = typeof props.unit === 'function' ? props.unit(amount, of) : props.unit
  return unit ? `${say(amount)}\u00a0${unit}` : say(amount)
}

const limit = computed(() => (Number.isFinite(props.limit) ? props.limit : null))
/** There is none, or it is no number: a broken budget is not one without a limit. */
const noLimit = computed(() => (props.limit === null || props.limit === Number.POSITIVE_INFINITY ? t('ui.noLimit') : t('ui.limitNotKnown')))
const written = (amount: number): boolean => say(Math.abs(amount)) !== say(0)
/** Two that are written alike are one: a sum of hours is 120.00000000000001 and not over 120. */
const same = (one: number, other: number): boolean => say(one) === say(other) && !written(one - other)
/** Undefined for what is no number, also for the NaN of a division by nothing. */
const read = (amount: number | null | undefined): number | undefined => (!Number.isFinite(amount) ? undefined : limit.value !== null && same(amount!, limit.value) ? limit.value : amount!)
const known = computed(() => (props.loading ? undefined : read(props.value)))
const changes = computed(() => {
  const after = read(props.preview)
  return known.value === undefined || after === undefined || same(after, known.value) ? undefined : after
})
/** One that is no number is not compared with, and not named either. */
const mark = computed(() => (read(props.mark?.value) === undefined ? undefined : props.mark))
const drawing = computed(() => (known.value === undefined || limit.value === null ? undefined : draw({ value: known.value, limit: limit.value, preview: changes.value, mark: mark.value?.value, reach: props.reach })))
const places = computed(() => drawing.value && placesOf(drawing.value))
const room = computed(() => (limit.value === null || known.value === undefined ? undefined : limit.value - (changes.value ?? known.value)))
const verdict = computed(() => {
  if (room.value === undefined || (room.value >= 0 && !props.remaining) || (room.value !== 0 && !written(room.value))) return undefined
  return t(room.value >= 0 ? 'ui.amountLeft' : props.target ? 'ui.amountMore' : 'ui.amountOver', { n: withUnit(Math.abs(room.value)) })
})
const tone = computed(() => {
  if (props.target || known.value === undefined || limit.value === null) return undefined
  if (known.value > limit.value) return 'danger'
  return props.warnAt !== undefined && known.value >= props.warnAt * limit.value ? 'warning' : undefined
})

/** The numbers as they are written, the first one apart: it leads. */
const numbers = computed(() => {
  const now = changes.value ?? known.value ?? 0
  if (limit.value === null) return { lead: '', amount: withUnit(now), rest: `, ${noLimit.value}` }
  const [lead = '', rest = ''] = t('ui.amountOf', { value: '\n', limit: withUnit(limit.value, true) }).split('\n')
  return { lead, amount: say(now), rest }
})
const sentence = computed(() => {
  if (known.value === undefined) return props.loading ? t('ui.loading') : (props.missing ?? t('ui.notKnown'))
  if (limit.value === null) return `${withUnit(known.value)}, ${noLimit.value}`
  return [
    t('ui.amountOf', { value: say(known.value), limit: withUnit(limit.value, true) }),
    changes.value === undefined ? undefined : t('ui.amountWith', { value: withUnit(changes.value) }),
    verdict.value,
    mark.value?.label,
  ].filter(Boolean).join(', ')
})
/** Without both numbers it is no meter, and the text is read as text. */
const role = computed(() => (drawing.value ? { role: 'meter', 'aria-label': props.label, 'aria-valuemin': Math.min(0, known.value!), 'aria-valuemax': Math.max(0, limit.value!, known.value!), 'aria-valuenow': known.value!, 'aria-valuetext': sentence.value } : {}))
const place = ({ from, to }: Place) => ({ '--from': `calc(${from})`, '--long': `max(0px, ${to} - (${from}))` })
</script>

<template>
  <div class="ui-meter" :data-show="show" :data-size="size" :data-tone="tone" :data-target="target || undefined" :aria-busy="loading || undefined">
    <div class="ui-meter__body" v-bind="role">
      <div v-if="show !== 'bar'" class="ui-meter__head">
        <span :class="show === 'all' ? 'ui-meter__label' : 'ui-visually-hidden'">{{ label }}</span>
        <span v-if="known === undefined" class="ui-meter__numbers" :data-waiting="loading || undefined">{{ loading ? '\u00a0' : sentence }}</span>
        <span v-else class="ui-meter__numbers">
          <bdi v-if="verdict" class="ui-meter__verdict" :data-over="room! < 0 || undefined">{{ verdict }}</bdi>
          <span class="ui-meter__amount"><span v-if="changes !== undefined" class="ui-meter__before"><bdi>{{ say(known) }}</bdi><Icon name="arrow-right" size="sm" class="ui-meter__to" /></span>{{ numbers.lead }}<strong><bdi>{{ numbers.amount }}</bdi></strong>{{ numbers.rest.startsWith(' ') ? ' ' : '' }}<span class="ui-meter__rest">{{ numbers.rest.trimStart() }}</span></span>
        </span>
      </div>
      <!-- The numbers stand in columns beside the bar: here only why there is none. -->
      <span v-else-if="!drawing" class="ui-meter__instead"><span class="ui-visually-hidden">{{ label }}: </span><template v-if="known !== undefined"><span class="ui-visually-hidden">{{ sentence }}</span><span aria-hidden="true">{{ noLimit.charAt(0).toLocaleUpperCase(locale) + noLimit.slice(1) }}</span></template><template v-else>{{ sentence }}</template></span>

      <!-- Without a limit there is nothing to draw; without a value the place stays, and is no zero. -->
      <div v-if="drawing || (show !== 'bar' && limit !== null)" class="ui-meter__bar" :data-empty="!drawing || undefined" aria-hidden="true">
        <span class="ui-meter__track" :style="{ '--long': places?.line ?? '100%' }" />
        <template v-if="drawing && places">
          <span class="ui-meter__part" :style="place(places.is)" />
          <span class="ui-meter__part" data-change :style="place(places.change)" />
          <span class="ui-meter__part" data-over :data-runs-on="(drawing.runsOn && drawing.changeOver.to === drawing.changeOver.from) || undefined" :style="place(places.over)" />
          <span class="ui-meter__part" data-over data-change :data-runs-on="drawing.runsOn || undefined" :style="place(places.changeOver)" />
          <span v-if="drawing.limit < 100 || drawing.fixed" class="ui-meter__limit" :style="{ '--from': places.line }" />
          <span v-if="places.tick" class="ui-meter__mark" :style="{ '--from': places.tick }" />
        </template>
        <Tooltip v-if="show === 'bar'" :text="`${label}: ${sentence}`" kind="label" />
      </div>
      <div v-if="mark && places && show === 'all'" class="ui-meter__foot"><span :style="{ '--from': places.tick ?? '100%' }">{{ mark.label }}</span></div>
    </div>
    <p v-if="note" class="ui-meter__note">{{ note }}</p>
  </div>
</template>

<style scoped src="./Meter.css"></style>
