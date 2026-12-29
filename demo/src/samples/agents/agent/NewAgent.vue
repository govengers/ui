<script setup lang="ts">
// A new agent begins with a job and no rights: everything it could do stands on Never until somebody says so.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useAct, type Refused } from '../act'
import { kits } from '../data/kits'
import { linkTo } from '../routes'
import { useStore } from '../store'

const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const router = useRouter()
const { state } = useStore()
const { act, busy } = useAct()
const kit = ref<string>(kits[0]!.id)
const name = ref('')
const job = ref('')
const refused = ref<Refused | null>(null)
const form = useTemplateRef<HTMLFormElement>('form')
watch(open, (now) => { if (now) { name.value = ''; job.value = ''; refused.value = null } })
watch([name, job], () => { refused.value = null })
const options = computed(() => kits.map(({ id, tools }) => ({ value: id, label: t(`agents.agent.create.kit.${id}`), description: tools.map((tool) => tool.name).join(', ') })))
const error = (field: string): string | undefined => (refused.value?.at === field ? refused.value.text : undefined)

async function create(): Promise<void> {
  refused.value = await act('createAgent', { name: name.value, job: job.value, kit: kit.value })
  if (refused.value !== null) {
    await nextTick()
    return form.value?.querySelector<HTMLElement>(`[name="${refused.value?.at}"]`)?.focus()
  }
  open.value = false
  await router.push(linkTo('agents.detail', { id: state.value.agents.at(-1)!.id })!)
}
</script>

<template>
  <Dialog v-model="open" :title="t('agents.agent.create.title')" :busy="busy" :dirty="name.trim() + job.trim() !== ''">
    <form id="new-agent" ref="form" class="create" novalidate @submit.prevent="create">
      <Field :label="t('agents.agent.create.name')" :hint="t('agents.agent.create.nameHint')" :error="error('name')"><Input v-model="name" name="name" /></Field>
      <Field :label="t('agents.agent.create.job')" :hint="t('agents.agent.create.jobHint')" :error="error('job')"><Textarea v-model="job" name="job" :rows="2" /></Field>
      <Field :label="t('agents.agent.create.tools')" :hint="t('agents.agent.create.toolsHint')" group><RadioGroup v-model="kit" name="kit" :options="options" /></Field>
      <p v-if="refused && refused.at === undefined" role="alert">{{ refused.text }}</p>
    </form>
    <template #actions="{ close }">
      <Button :disabled="busy" @click="close">{{ t('agents.desk.act.cancel') }}</Button>
      <Button type="submit" form="new-agent" variant="primary" data-action="createAgent" :loading="busy">{{ t('agents.agent.create.save') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.create { display: grid; gap: var(--ui-space-4); }
p { margin: 0; color: var(--ui-danger); }
</style>
