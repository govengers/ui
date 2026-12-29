<script setup lang="ts">
// Something for an agent to do, now: what, and who. A conversation hands over what was asked in it.
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Select from '../../../../../ui/Select/Select.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useAct, type Refused } from '../act'
import { linkTo } from '../routes'
import { canStart } from '../rules/runs'
import { useStore } from '../store'

const props = defineProps<{ agent?: string | undefined; text?: string | undefined }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
// There are two on a page with a conversation: the frame's and its own.
const id = useId()
const router = useRouter()
const { state } = useStore()
const { act, busy } = useAct()
const text = ref('')
const agent = ref('')
const error = ref<Refused | null>(null)
const form = useTemplateRef<HTMLFormElement>('form')
const agents = computed(() => state.value.agents.filter(canStart).map((each) => ({ value: each.id, label: each.name })))
watch(open, (now) => { if (now) { text.value = props.text ?? ''; agent.value = [props.agent, agent.value, 'handbook'].find((id) => agents.value.some(({ value }) => value === id)) ?? agents.value[0]?.value ?? ''; error.value = null } })
watch(text, () => { error.value = null })

async function start(): Promise<void> {
  error.value = await act('startTask', { agent: agent.value, text: text.value })
  if (error.value !== null) {
    await nextTick()
    return form.value?.querySelector<HTMLElement>(`[name="${error.value?.at}"]`)?.focus()
  }
  open.value = false
  const run = state.value.runs.at(-1)!
  await router.push(linkTo('runs.detail', { id: run.id }) ?? linkTo('desk', {}, { item: run.id })!)
}
</script>

<template>
  <Dialog v-model="open" :title="t('agents.task.title')" :busy="busy" :dirty="text.trim() !== (props.text ?? '').trim()">
    <form :id="id" ref="form" class="task" novalidate @submit.prevent="start">
      <Field :label="t('agents.task.what')" :hint="t('agents.task.whatHint')" :error="error?.at === 'task' ? error.text : undefined"><Textarea v-model="text" name="task" :rows="3" /></Field>
      <Field :label="t('agents.task.who')" :error="error?.at === 'agent' ? error.text : undefined"><Select v-model="agent" name="agent" :options="agents" /></Field>
      <p v-if="error && error.at === undefined" role="alert">{{ error.text }}</p>
    </form>
    <template #actions="{ close }">
      <Button variant="ghost" :disabled="busy" @click="close">{{ t('agents.desk.act.cancel') }}</Button>
      <Button type="submit" :form="id" variant="primary" data-action="startTask" :loading="busy">{{ t('agents.task.start') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.task { display: grid; gap: var(--ui-space-4); }
p { margin: 0; color: var(--ui-danger); }
</style>
