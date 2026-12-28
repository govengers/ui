<script setup lang="ts">
// Before the whole fleet rests: what that does, in numbers. It can be taken back, so it is a question and no warning.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import { useAct } from '../act'
import { effectOfPause } from '../commands/fleet'
import { useWords } from '../parts/words'
import { isYours } from '../rules/runs'
import { addDays } from '../rules/time'
import { useStore } from '../store'

const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { state, now } = useStore()
const { act, busy } = useAct()
const { time } = useWords()
// Kept while it closes: the numbers are those the person has read.
const effect = computed((was: { runs: number; planned: number; until: number; yours: number } | undefined) => (open.value || was === undefined ? { ...effectOfPause(state.value, now()), until: addDays(now(), 1), yours: state.value.runs.filter(isYours).length } : was))
const error = ref<string>()
async function pause(): Promise<void> {
  const refused = await act('pauseFleet', {})
  error.value = refused?.text
  if (refused === null) open.value = false
}
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t('agents.fleet.pauseTitle')" :busy="busy" :error="error">
    <ul>
      <li>{{ effect.runs === 0 ? t('agents.fleet.noneStops') : t('agents.fleet.runsStop', { n: effect.runs }, effect.runs) }}</li>
      <li v-if="effect.planned > 0">{{ t('agents.fleet.plannedOut', { n: effect.planned, time: time(effect.until) }, effect.planned) }}</li>
      <li v-if="effect.yours > 0">{{ t('agents.fleet.keepsYours') }}</li>
    </ul>
    <template #actions="{ close }">
      <Button @click="close">{{ t('agents.fleet.rules.cancel') }}</Button>
      <Button variant="primary" data-action="pauseFleet" :loading="busy" @click="pause">{{ t('agents.fleet.pause') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
ul { margin: 0; padding-inline-start: var(--ui-space-4); display: grid; gap: var(--ui-space-2); }
</style>
