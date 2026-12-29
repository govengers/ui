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
import { get } from '../rules/tables'
import { addDays } from '../rules/time'
import { useStore } from '../store'

const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { state, now } = useStore()
const { act, busy } = useAct()
const { time, when } = useWords()
// Kept while it closes: the numbers are those the person has read.
const effect = computed((was: (ReturnType<typeof effectOfPause> & { until: number; yours: number }) | undefined) => (open.value || was === undefined ? { ...effectOfPause(state.value, now()), until: addDays(now(), 1), yours: state.value.runs.filter(isYours).length } : was))
const first = computed(() => effect.value.planned[0])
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
      <li>{{ t('agents.fleet.pauseLasts') }}<template v-if="first">{{ ' ' + t('agents.fleet.plannedOut', { agent: get(state, 'agents', first.agent).name, at: when(first.at), n: effect.planned.length, time: time(effect.until) }, effect.planned.length) }}</template></li>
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
