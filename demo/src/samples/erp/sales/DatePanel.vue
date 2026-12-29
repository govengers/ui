<script setup lang="ts">
// The date a new order can have, worked out while it is written: the earliest day, what can be agreed
// when that is after the wish, and what decides it.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Field from '../../../../../ui/Field/Field.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { useWords } from '../words'
import type { ShownOffers } from '../world/reads'
import MovingDate from './MovingDate.vue'

export type Choice = ShownOffers['offers'][number]['choice']
const props = defineProps<{ offers: ShownOffers | null | undefined; wanted: boolean; /** A line says no number that can be made. */ open: boolean; loading: boolean; /** The date is that of what stood in the form a moment ago. */ behind: boolean; error: boolean }>()
defineEmits<{ retry: [] }>()
const choice = defineModel<Choice>({ required: true })
const { t } = useI18n()
const words = useWords()

/** What was chosen is not offered any more: the first one holds in any case. */
watch(() => props.offers, (now) => { if (now && !now.offers.some((offer) => offer.choice === choice.value)) choice.value = 'all' })
/** What the date is against the wish, and what has to happen for it: a part that nobody has ordered is no delivery yet. */
const against = computed(() => {
  const { after, waitsFor } = props.offers!
  const open = waitsFor.filter((part) => part.open).length
  const wish = !props.wanted ? t('erp.draft.noWish') : after > 0 ? words.value.say('erp.draft.after', {}, after) : t('erp.draft.inTime')
  return open === 0 ? wish : `${wish}, ${words.value.say('erp.draft.ifOrdered', {}, open)}`
})
const options = computed(() => props.offers!.offers.map(({ choice: value, deliveries }) => ({
  value, label: t(`erp.draft.${value}`),
  detail: value === 'split' ? undefined : words.value.day(deliveries.at(-1)!.day),
  // One line for each truck.
  description: value === 'split' ? deliveries.map(({ day, goods }) => words.value.say('erp.draft.part', { day, goods: words.value.list(goods.map(({ quantity, name }) => `${quantity} ${name}`)) })).join('\n') : value === 'wish' ? t('erp.draft.wishNote') : undefined,
})))
/** What the date hangs on besides the first of them: every part that nobody has ordered, for that is what has to be done, then the next deliveries. */
const also = computed(() => {
  const rest = props.offers!.waitsFor.slice(1)
  const open = rest.filter((part) => part.open)
  return [...open, ...rest.filter((part) => !part.open).slice(0, Math.max(0, 3 - open.length))]
})
const reason = computed(() => {
  const { waitsFor: [first], build } = props.offers!
  const work = build > 0 ? words.value.say('erp.draft.build', {}, build) : ''
  return [first === undefined ? t('erp.draft.fromStock') : words.value.say(first.open ? 'erp.draft.toBuy' : 'erp.draft.ordered', { name: first.name, day: first.day }), work].filter(Boolean).join(' ')
})
</script>

<template>
  <Card as="section" :title="t('erp.draft.earliest')" :aria-busy="loading || behind || undefined">
    <EmptyState v-if="error" kind="failed" :title="t('erp.draft.failed')" :description="t('erp.draft.failedHint')">
      <template #action><Button size="sm" @click="$emit('retry')">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <div v-else-if="offers" class="panel" :data-open="open || undefined">
      <p class="when" aria-live="polite" :data-behind="behind || undefined"><strong class="ui-display"><MovingDate :date="offers.ship" /></strong><span>{{ open ? t('erp.draft.howMany') : behind ? t('erp.draft.again') : against }}</span></p>
      <Field v-if="offers.offers.length > 1" :inert="open" group :label="t('erp.draft.offer')"><RadioGroup v-model="choice" name="choice" :options="options" /></Field>
      <div class="why" :inert="open">
        <h3>{{ t('erp.draft.decided') }}</h3>
        <p>{{ reason }}</p>
        <ul v-if="also.length > 0">
          <li class="also">{{ t('erp.draft.also') }}</li>
          <li v-for="part in also" :key="part.part"><span>{{ part.name }}<span v-if="part.open" class="open">{{ t('erp.draft.open') }}</span></span><span class="day">{{ words.day(part.day) }}</span></li>
        </ul>
      </div>
    </div>
    <Skeleton v-else-if="loading" :lines="4" />
    <p v-else class="first">{{ t(open ? 'erp.draft.howMany' : 'erp.draft.first') }}</p>
  </Card>
</template>

<style scoped>
.panel { display: grid; gap: var(--ui-space-5); }
.when { display: grid; margin: 0; }
.when strong { font-size: var(--ui-text-2xl); line-height: var(--ui-leading-tight); }
/* The date of what stood there before. */
.when[data-behind] strong, .panel[data-open] > :not(.when) { opacity: 0.4; }
.when > span, .why p { color: var(--ui-ink-2); }
.why h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-md); }
.why p { margin: 0; }
.why ul { display: grid; margin: var(--ui-space-2) 0 0; padding: 0; list-style: none; }
.why li { display: flex; justify-content: space-between; gap: var(--ui-space-3); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.panel :deep(.ui-radio-group__description) { white-space: pre-line; }
.open { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
li.also { border: 0; padding-block-end: 0; color: var(--ui-muted); }
.day { font-variant-numeric: tabular-nums lining-nums; white-space: nowrap; }
.first { margin: 0; color: var(--ui-muted); }
</style>
