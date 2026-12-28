<script setup lang="ts">
// Before a draft goes live: what will be different from now on, which cases are newly wrong, and then a reason.
import { nextTick, ref, shallowRef, useTemplateRef, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useAct, type Refused } from '../act'
import ChangeList from '../agent/ChangeList.vue'
import { useAgent } from '../agent/useAgent'
import type { Agent, Id } from '../model'
import type { SetupChange } from '../rules/changes'
import { compare, type Compared } from '../rules/tests'
import { useStore } from '../store'

const props = defineProps<{ agent: Id }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { state } = useStore()
const { act, busy } = useAct()
const { agent, changes, test, stand } = useAgent(() => props.agent)
/** What it is about, kept while it closes: once it is live there is no draft any more. */
const about = shallowRef<{ agent: Agent; changes: SetupChange[]; worse: Compared[]; version: number }>()
watchEffect(() => {
  if (!open.value || !agent.value?.draft) return
  const worse = test.value === undefined || stand.value === 'free' ? [] : compare(state.value, test.value).filter((each) => each.change === 'worse')
  about.value = { agent: agent.value, changes: changes.value, worse, version: agent.value.draft.version }
})
const reason = ref('')
const refused = ref<Refused | null>(null)
const form = useTemplateRef<HTMLFormElement>('form')
watch(open, (now) => { if (now) { reason.value = ''; refused.value = null } })
watch(reason, () => { refused.value = null })

async function publish(): Promise<void> {
  refused.value = await act('publishDraft', { agent: props.agent, reason: reason.value })
  if (refused.value === null) { open.value = false; return }
  await nextTick()
  form.value?.querySelector<HTMLElement>(`[name="${refused.value.at}"]`)?.focus()
}
</script>

<template>
  <Dialog v-model="open" :title="t('agents.agent.publish.title', { name: about?.agent.name, n: about?.version })" :busy="busy" :error="refused && refused.at !== 'reason' ? refused.text : undefined" :dirty="false">
    <form :id="`publish-${props.agent}`" ref="form" class="publish" novalidate @submit.prevent="publish">
      <p>{{ t(about?.agent.live === 0 ? 'agents.agent.publish.first' : 'agents.agent.publish.text') }}</p>
      <ChangeList v-if="about" :agent="about.agent" :changes="about.changes" />
      <section v-if="about && about.worse.length > 0" class="worse">
        <h3>{{ t('agents.agent.publish.worse', { n: about.worse.length }, about.worse.length) }}</h3>
        <ul><li v-for="each in about.worse" :key="each.case.id">{{ each.case.n }} {{ each.case.title }}</li></ul>
        <Field :label="t('agents.agent.publish.reason')" :error="refused?.at === 'reason' ? refused.text : undefined"><Input v-model="reason" name="reason" /></Field>
      </section>
    </form>
    <template #actions="{ close }">
      <Button @click="close">{{ t('agents.desk.act.cancel') }}</Button>
      <Button type="submit" :form="`publish-${props.agent}`" variant="primary" data-action="publishDraft" :loading="busy">{{ t('agents.agent.publish.open', { n: about?.version }) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.publish { display: grid; gap: var(--ui-space-5); }
p { margin: 0; }
.worse { display: grid; gap: var(--ui-space-3); padding: var(--ui-space-4); border-radius: var(--ui-radius-card); background: var(--ui-warning-soft); color: var(--ui-on-warning-soft); }
h3 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
ul { margin: 0; padding-inline-start: var(--ui-space-5); }
</style>
