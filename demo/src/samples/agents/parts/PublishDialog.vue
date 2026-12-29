<script setup lang="ts">
// Before a draft goes live: what will be different from now on, which cases are newly wrong or unknown, and then a reason.
import { nextTick, ref, shallowRef, useTemplateRef, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useAct, type Refused } from '../act'
import ChangeList from '../agent/ChangeList.vue'
import { useChangeWords } from '../agent/changeWords'
import { useSaveFirst } from '../agent/saveFirst'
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
const { sidesOf } = useChangeWords()
const saveFirst = useSaveFirst()
const { agent, changes, test, stand } = useAgent(() => props.agent)
/** What it is about, kept while it closes: once it is live there is no draft any more. */
const about = shallowRef<{ agent: Agent; changes: SetupChange[]; doubts: { why: 'worse' | 'missed' | 'fresh'; cases: Compared[] }[]; version: number }>()
watchEffect(() => {
  if (!open.value || !agent.value?.draft) return
  const compared = test.value === undefined || stand.value === 'free' ? [] : compare(state.value, test.value)
  const doubts = (['worse', 'missed', 'fresh'] as const).map((why) => ({ why, cases: compared.filter((each) => (why === 'fresh' ? each.fresh : each.change === why)) })).filter(({ cases }) => cases.length > 0)
  about.value = { agent: agent.value, changes: changes.value, doubts, version: agent.value.draft.version }
})
const reason = ref('')
const refused = ref<Refused | null>(null)
const form = useTemplateRef<HTMLFormElement>('form')
watch(open, (now) => { if (now) { reason.value = ''; refused.value = null } })
watch(reason, () => { refused.value = null })

async function publish(): Promise<void> {
  refused.value = await saveFirst(props.agent) ?? await act('publishDraft', { agent: props.agent, reason: reason.value })
  if (refused.value === null) { open.value = false; return }
  await nextTick()
  form.value?.querySelector<HTMLElement>(`[name="${refused.value.at}"]`)?.focus()
}
</script>

<template>
  <Dialog v-model="open" :title="t('agents.agent.publish.title', { name: about?.agent.name, n: about?.version })" :busy="busy" :error="refused && refused.at !== 'reason' ? refused.text : undefined" :dirty="false">
    <form :id="`publish-${props.agent}`" ref="form" class="publish" novalidate @submit.prevent="publish">
      <p>{{ t(about?.agent.live === 0 ? 'agents.agent.publish.first' : 'agents.agent.publish.text') }}</p>
      <ChangeList v-if="about" :changes="about.changes" v-bind="sidesOf(about.agent)" />
      <section v-if="about && about.doubts.length > 0" class="doubts">
        <template v-for="{ why, cases } in about.doubts" :key="why">
          <h3>{{ t(`agents.agent.publish.${why}`, { n: cases.length }, cases.length) }}</h3>
          <ul><li v-for="each in cases" :key="each.case.id">{{ each.case.n }} {{ each.case.title }}</li></ul>
        </template>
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
.doubts { display: grid; gap: var(--ui-space-3); padding: var(--ui-space-4); border-radius: var(--ui-radius-card); background: var(--ui-warning-soft); color: var(--ui-on-warning-soft); }
h3 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
ul { margin: 0; padding-inline-start: var(--ui-space-5); }
</style>
