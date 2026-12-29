<script setup lang="ts">
// An operation to another day without a drag: for phones, for keys, and for who wants to compare. What
// follows from the chosen day stands beside the button before it is pressed.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import { formatNumber } from '../../../../../ui/format'
import { useSubmit } from '../../../../../ui/submit'
import { formOf, useWords } from '../words'
import type { MoveOption } from '../world/hall'
import MoveDays from './MoveDays.vue'
import type { Asked, Making } from './useMaking'

const asked = defineModel<Asked | undefined>({ required: true })
const props = defineProps<{ move: Making['move'] }>()
const { t, locale } = useI18n()
const words = useWords()

/** What it was asked for stays in it on its way out. */
const last = ref<Asked>()
const choice = ref<MoveOption>()
/** Each time it opens it is another question. */
const nth = ref(0)
watch(asked, (now) => {
  if (now === undefined) return
  last.value = now
  choice.value = undefined
  nth.value += 1
}, { immediate: true })

/** The day it ships on when that is another one than now. */
const worse = computed(() => (choice.value !== undefined && choice.value.ships !== last.value?.order.ships ? choice.value.late > (last.value?.order.daysLate ?? 0) : undefined))
const follows = computed(() => {
  if (choice.value === undefined) return ''
  const { follows: behind, full, ships, late } = choice.value
  const said = [
    ...(behind.length === 0 ? [] : [t('erp.production.dialog.follows', { ops: words.value.list(behind.map((each) => words.value.say('erp.production.dialog.followsOn', { op: each.op, day: each.day }))) }, behind.length)]),
    ...full.map((cell) => words.value.say('erp.production.overLead', { op: cell.op, day: cell.day, over: formatNumber(cell.over, locale.value) }, formOf(cell.over))),
    worse.value === undefined ? words.value.say('erp.production.dialog.still', { day: ships }, late) : late > 0 ? words.value.say('erp.production.dialog.late', { day: ships }, late) : words.value.say('erp.production.dialog.ships', { day: ships }),
  ]
  return said.map((sentence) => (sentence.endsWith('.') ? sentence : `${sentence}.`)).join(' ')
})

const { form, busy, error } = useSubmit(async () => {
  if (asked.value === undefined || choice.value === undefined) return
  await props.move(asked.value.order.id, asked.value.op, choice.value.day, 'throw')
  asked.value = undefined
})
</script>

<template>
  <Dialog :model-value="asked !== undefined" size="sm" :title="last ? words.say('erp.production.dialog.title', { op: last.op, order: last.order.id }) : ''" :busy="busy" :error="error" :form="form" :dirty="false" @update:model-value="asked = undefined">
    <MoveDays v-if="last" :key="nth" v-model="choice" :asked="last" />
    <template #actions="{ close }">
      <p role="status" :data-late="worse || (choice?.full.length ?? 0) > 0 || undefined">{{ follows }}</p>
      <Button :disabled="busy" @click="close">{{ t('erp.production.dialog.keep') }}</Button>
      <Button type="submit" variant="primary" data-action="moveOperation" :loading="busy" :disabled="choice === undefined">{{ choice ? words.say('erp.production.dialog.go', { day: choice.day }) : t('erp.production.move') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
p { flex: 1 1 100%; margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
p[data-late] { color: var(--ui-danger); }
</style>
