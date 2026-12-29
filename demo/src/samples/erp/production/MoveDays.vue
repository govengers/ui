<script setup lang="ts">
// The days an operation could go to, each with the hours its work centre would have then.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Field from '../../../../../ui/Field/Field.vue'
import { formatNumber } from '../../../../../ui/format'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { errorText } from '../../../../../ui/submit'
import { formOf, useWords } from '../words'
import { live } from '../world'
import type { MoveOption } from '../world/hall'
import { tooFull } from './tooFull'
import type { Asked } from './useMaking'

const props = defineProps<{ asked: Asked }>()
/** The chosen day with what follows from it. */
const choice = defineModel<MoveOption | undefined>({ required: true })
const { t, locale } = useI18n()
const words = useWords()
const read = useLive(live.moves, () => ({ id: props.asked.order.id, op: props.asked.op }))
const moves = computed(() => read.data.value)

watch(moves, (now, before) => {
  if (now === undefined) return
  if (before !== undefined) return void (choice.value = now.options.find((option) => option.day === choice.value?.day))
  // The next day with room, for what goes along as well, that makes no customer wait longer; where there is none, the person decides.
  choice.value = now.options.find((option) => option.day > now.now && option.hours <= option.capacity && option.full.length === 0 && option.ships <= props.asked.order.ships)
})

const hours = (n: number): string => formatNumber(n, locale.value)
const options = computed(() => (moves.value?.options ?? []).map((option) => {
  const over = Math.round((option.hours - option.capacity) * 100) / 100
  const own = [option.day === moves.value?.now ? t('erp.production.dialog.here') : '', over > 0 ? t('erp.production.dialog.over', { over: hours(over) }, formOf(over)) : '', option.ships > props.asked.order.ships ? words.value.say('erp.production.dialog.later', { day: option.ships }) : ''].filter(Boolean).join(', ')
  const said = [own, tooFull(option, words.value)].filter(Boolean).join('. ').replaceAll('..', '.')
  return { value: option.day, disabled: option.day === moves.value?.now, label: words.value.weekday(option.day), detail: t('erp.production.hoursOf', { hours: hours(option.hours), capacity: hours(option.capacity) }), description: said || undefined }
}))
</script>

<template>
  <EmptyState v-if="read.error.value" kind="failed" :description="errorText(read.error.value, t)"><template #action><Button @click="read.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
  <Skeleton v-else-if="!moves" shape="row" :count="6" />
  <template v-else>
    <p v-if="moves.partsOn">{{ words.say('erp.production.dialog.partsOn', { day: moves.partsOn }) }}</p>
    <Field :label="t('erp.production.dialog.day')" group>
      <RadioGroup :model-value="choice?.day ?? null" name="day" :options="options" @update:model-value="choice = moves.options.find((option) => option.day === $event)" />
    </Field>
  </template>
</template>

<style scoped>
p { margin: 0 0 var(--ui-space-4); color: var(--ui-ink-2); }
</style>
