<script setup lang="ts">
// A word to a running agent. It reads it after its present step, or at once; until then the message
// stands over the field and can be taken back.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerSendOption, ComposerTrigger } from '../../../../../ui/blocks/Composer/composer'
import { accepted, useAct } from '../act'
import type { Run } from '../model'
import { isWorking, nameOf } from '../rules/runs'
import { useStore } from '../store'
import ToldLine from './ToldLine.vue'

const props = defineProps<{ run: Run }>()
const { t } = useI18n()
const { state, lostSince } = useStore()
const { act } = useAct()
/** What is being written; the view keeps it in sight when the run is over meanwhile. */
const text = defineModel<string>({ required: true })
const send = (words: string, now = false): Promise<void> => accepted(act('steerRun', { run: props.run.id, text: words, now }))
/** Only what works can be interrupted. */
const options = computed((): ComposerSendOption[] => (!isWorking(props.run) ? [] : [{ label: t('agents.run.tell.now'), icon: 'zap', hint: t('agents.run.tell.nowHint'), action: 'steerRun', send: ({ text: words }) => send(words, true) }]))
/** What one points at while it works: a file it has changed, another run. */
const triggers = computed((): ComposerTrigger[] => [{
  sign: '@', label: t('agents.run.tell.about'),
  options: [
    ...props.run.files.map(({ name }) => ({ value: name, label: name, icon: 'file' as const, insert: name })),
    ...state.value.runs.filter(({ id, agent }) => id !== props.run.id && agent === props.run.agent).slice(-20).reverse().map(({ id, title }) => ({ value: id, label: title, hint: id, icon: 'chart-no-axes-gantt' as const, insert: id })),
  ],
}])
</script>

<template>
  <Composer v-model="text" class="tell" :label="t('agents.run.tell.label', { agent: nameOf(state, run.agent) })" :send="({ text: words }) => send(words)" action="steerRun" :send-options="options" :triggers="triggers" :draft-key="run.id" :offline="lostSince !== null">
    <template v-if="run.told" #above><ToldLine :run="run" /></template>
  </Composer>
</template>

<style scoped>
/* As wide as what stands over it. */
.tell { flex: 1 1 100%; min-inline-size: 0; max-inline-size: var(--ui-content-max); }
</style>
