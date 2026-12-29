<script setup lang="ts">
// A word to a running agent. It reads it after its present step, or at once; until then the message
// stands over the field and can be taken back.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerSendOption, ComposerTrigger } from '../../../../../ui/blocks/Composer/composer'
import { accepted, useAct } from '../act'
import type { Run } from '../model'
import { nameOf } from '../rules/runs'
import { useStore } from '../store'

const props = defineProps<{ run: Run }>()
const { t } = useI18n()
const { state, lostSince } = useStore()
const { act, busy } = useAct()
const text = ref('')
/** Why it could not be taken back; what went wrong with sending says the field itself. */
const error = ref('')

/** What waits already goes along: it reads both at once. */
const told = (words: string): string => (props.run.told === null ? words : `${props.run.told.text}\n${words}`)
const send = (words: string, now = false): Promise<void> => accepted(act('steerRun', { run: props.run.id, text: words.trim() === '' ? '' : told(words), now }))
const options = computed((): ComposerSendOption[] => [{ label: t('agents.run.tell.now'), icon: 'zap', hint: t('agents.run.tell.nowHint'), action: 'steerRun', send: ({ text: words }) => send(words, true) }])
async function takeBack(): Promise<void> { error.value = (await act('takeBackMessage', { run: props.run.id }))?.text ?? '' }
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
    <template v-if="run.told || error" #above>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div v-if="run.told" class="told" role="status">
        <p><span>{{ t('agents.run.tell.waits') }}</span>{{ run.told.text }}</p>
        <Button size="sm" data-action="takeBackMessage" :loading="busy" @click="takeBack">{{ t('agents.run.tell.takeBack') }}</Button>
      </div>
    </template>
  </Composer>
</template>

<style scoped>
/* As wide as what stands over it. */
.tell { flex: 1 1 100%; min-inline-size: 0; max-inline-size: var(--ui-content-max); }
.told { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); }
p { margin: 0; min-inline-size: 0; overflow-wrap: anywhere; white-space: pre-line; }
.told span { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.error { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
