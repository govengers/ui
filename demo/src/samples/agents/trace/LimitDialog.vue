<script setup lang="ts">
// How often an agent may do the same step in one run, with what that would have changed this month. It
// counts at once, for runs that are at work too, and can be taken back.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import { useAct } from '../act'
import type { Agent } from '../model'
import { useWords } from '../parts/words'
import { isWorking } from '../rules/runs'
import { endedBy } from '../rules/trace'
import { useStore } from '../store'

const props = defineProps<{ agent: Agent }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { state } = useStore()
const { act, busy } = useAct()
const { euro } = useWords()
const suggested = 12
const times = ref<number | null>(suggested)
const error = ref<string>()
watch(open, (now) => { if (now) { times.value = props.agent.sameStep ?? suggested; error.value = undefined } })

const ended = computed(() => (times.value === null || times.value < 1 ? [] : endedBy(state.value, props.agent.id, times.value)))
const effect = computed(() => {
  const [first] = ended.value
  if (first === undefined) return t('agents.trace.effectNone')
  return ended.value.length === 1 ? t('agents.trace.effectOne', { run: first.run.id, cents: euro(first.cents), of: euro(first.run.cost) })
    : t('agents.trace.effectMany', { n: ended.value.length, cents: euro(ended.value.reduce((sum, each) => sum + each.run.cost - each.cents, 0)) })
})
/** Whom it meets at once. */
const now = computed(() => state.value.runs.filter((run) => run.agent === props.agent.id && isWorking(run)).map(({ id }) => id).join(', '))
async function save(): Promise<void> {
  const refused = await act('setLimit', { agent: props.agent.id, sameStep: times.value ?? 0 })
  error.value = refused?.text
  if (refused === null) open.value = false
}
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t('agents.trace.limitTitle', { agent: agent.name })" :busy="busy" :error="error" :dirty="false">
    <form id="limit" @submit.prevent="save">
      <Field :label="t('agents.trace.sameStep')" :hint="t('agents.trace.sameStepHint')"><NumberField v-model="times" name="sameStep" :min="1" :max="99" /></Field>
      <p role="status">{{ effect }}</p>
      <p>{{ now === '' ? t('agents.trace.limitNext') : t('agents.trace.limitNow', { runs: now }) }}</p>
    </form>
    <template #actions="{ close }">
      <Button @click="close">{{ t('agents.desk.act.cancel') }}</Button>
      <Button type="submit" form="limit" variant="primary" data-action="setLimit" :loading="busy">{{ t('agents.trace.setLimit') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
form { display: grid; gap: var(--ui-space-4); }
p { margin: 0; color: var(--ui-ink-2); }
</style>
