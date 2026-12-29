<script setup lang="ts">
// One case: what happened, what is right, and what both versions do with it, step by step, with the step that
// came too late. Whoever knows better corrects the right answer here.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Select from '../../../../../ui/Select/Select.vue'
import { useAct, type Refused } from '../act'
import { changeMarks } from '../marks'
import StateMark from '../parts/StateMark.vue'
import { linkTo } from '../routes'
import { lateAt, stepsOn } from '../rules/caseSteps'
import { find } from '../rules/tables'
import { liveSetup, workingOf, type Compared } from '../rules/tests'
import { useStore } from '../store'
import { useResultWords } from './resultWords'
import type { OpenTest } from './useTest'

const props = defineProps<{ shown: OpenTest; each: Compared }>()
const { t } = useI18n()
const { act, busy } = useAct()
const { state } = useStore()
const { alone, set, test, agent: owner, published } = props.shown
const measure = computed(() => set.value!.measure)
const { amount, how, sections } = useResultWords()

const versions = computed(() => {
  if (props.each.fresh || (alone.value && (props.each.change === 'missed' || props.each.change === 'open'))) return []
  const { live, draft } = props.each
  const against = test.value?.against ?? { ...workingOf(liveSetup(owner.agent.value!)), version: owner.agent.value!.live }
  const before = { name: t('agents.agent.version', { n: against.version }), result: live, steps: stepsOn(measure.value, against, live) }
  if (draft === null || alone.value) return [before]
  return [before, { name: t(published.value ? 'agents.agent.version' : 'agents.agent.draft', { n: test.value!.version }), result: draft, steps: stepsOn(measure.value, test.value!, draft) }]
})
const mark = computed(() => (props.each.fresh || props.each.change === 'open' ? changeMarks.open : alone.value && props.each.change !== 'missed' ? { ...changeMarks[props.each.change], word: `agents.test.only.${props.each.change}` } : changeMarks[props.each.change]))

/** One that somebody kept leads back to where it happened: a run, or an answer in a conversation. */
const origin = computed(() => {
  const { from } = props.each.case
  if (from === undefined) return undefined
  const run = find(state.value, 'runs', from)
  if (run) return { to: linkTo('runs.detail', { id: run.id })!, title: run.id }
  const thread = find(state.value, 'threads', find(state.value, 'messages', from)?.thread ?? '')
  return thread && { to: linkTo('chat.thread', { id: thread.id })!, title: thread.title }
})

/** What was begun here before somebody looked at another case. */
const before = props.shown.begun.get(props.each.case.id)
const asks = ref(before?.what ?? null)
const right = ref<number | null>(before?.right ?? null)
const reason = ref(before?.reason ?? '')
watch([asks, right, reason], () => {
  const { begun } = props.shown
  if (asks.value === null) begun.delete(props.each.case.id)
  else begun.set(props.each.case.id, { what: asks.value, right: right.value, reason: reason.value })
})
const refused = ref<Refused | null>(null)
const form = useTemplateRef<HTMLFormElement>('form')
async function begin(what: 'right' | 'out'): Promise<void> {
  asks.value = what
  right.value = props.each.case.right
  reason.value = ''
  refused.value = null
  await nextTick()
  form.value?.querySelector<HTMLElement>('input, select, button[role="combobox"]')?.focus()
}
async function send(): Promise<void> {
  const { id } = props.each.case
  refused.value = asks.value === 'right' ? await act('correctCase', { case: id, right: right.value ?? -1 }) : await act('leaveOutCase', { case: id, reason: reason.value })
  if (refused.value === null) asks.value = null
}
</script>

<template>
  <PaneHead :title="`${each.case.n} ${each.case.title}`">
    <template #actions>
      <Button variant="ghost" size="sm" :label="t('agents.test.keys.previous')" keys="k" @click="shown.step(-1)"><template #icon><Icon name="chevron-up" /></template></Button>
      <Button variant="ghost" size="sm" :label="t('agents.test.keys.next')" keys="j" @click="shown.step(1)"><template #icon><Icon name="chevron-down" /></template></Button>
    </template>
  </PaneHead>
  <article class="case" :data-case="each.case.n">
    <p class="mark"><StateMark :mark="mark" word /></p>
    <p v-if="each.case.leftOut !== null" class="origin">{{ t('agents.test.cases.leftOut', { reason: each.case.leftOut }) }}</p>
    <p v-if="each.case.story !== `${each.case.title}.`">{{ each.case.story }}</p>
    <p v-if="origin" class="origin">{{ t('agents.test.cases.from') }} <RouterLink :to="origin.to">{{ origin.title }}</RouterLink></p>
    <p class="right"><span>{{ t('agents.test.cases.right') }}</span><strong>{{ amount(measure, each.case.right) }}</strong></p>
    <div v-if="versions.length > 0" class="both" :data-one="versions.length === 1 || undefined">
      <section v-for="version in versions" :key="version.name">
        <h3>{{ version.name }}</h3>
        <p class="answer" :data-wrong="version.result.right ? undefined : each.change">{{ amount(measure, version.result.amount) }} <span>{{ how(measure, version.result) }}</span></p>
        <ol>
          <li v-for="(step, at) in version.steps" :key="step" >{{ t(`agents.test.step.${step}`, { amount: amount(measure, version.result.amount) }) }}<template v-if="at === lateAt(version.steps)">, <strong class="late">{{ t('agents.test.late') }}</strong></template></li>
        </ol>
      </section>
    </div>
    <form v-if="asks" ref="form" class="edit" novalidate @submit.prevent="send">
      <Field v-if="asks === 'right'" :label="t('agents.test.correct.label')" :error="refused?.text">
        <Select v-if="measure === 'section'" v-model="right" name="right" :options="sections()" />
        <MoneyInput v-else v-model="right" name="right" :min="0" align="start" />
      </Field>
      <Field v-else :label="t('agents.test.out.label')" :error="refused?.text"><Input v-model="reason" name="reason" /></Field>
      <div class="acts">
        <Button type="submit" size="sm" variant="primary" :data-action="asks === 'right' ? 'correctCase' : 'leaveOutCase'" :loading="busy">{{ t(`agents.test.${asks === 'right' ? 'correct' : 'out'}.save`) }}</Button>
        <Button size="sm" variant="ghost" @click="asks = null">{{ t('agents.desk.act.cancel') }}</Button>
      </div>
    </form>
    <div v-else class="acts">
      <Button size="sm" @click="begin('right')">{{ t('agents.test.correct.open') }}</Button>
      <Button v-if="each.case.leftOut === null" size="sm" @click="begin('out')">{{ t('agents.test.out.open') }}</Button>
    </div>
  </article>
</template>

<style scoped>
.case { display: grid; gap: var(--ui-space-5); align-content: start; }
p { margin: 0; }
.mark { margin-block-end: calc(-1 * var(--ui-space-3)); font-size: var(--ui-text-sm); }
.right { display: flex; justify-content: space-between; gap: var(--ui-space-4); padding-block: var(--ui-space-3); border-block: var(--ui-border-width) solid var(--ui-divider); }
.right strong, .answer { font-family: var(--ui-font-figures); font-variant-numeric: tabular-nums; }
.origin { margin-block-start: calc(-1 * var(--ui-space-3)); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.both { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-5); font-size: var(--ui-text-sm); }
.both[data-one] { grid-template-columns: minmax(0, 1fr); }
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.answer span { font-family: var(--ui-font-sans); color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.answer[data-wrong] { color: var(--ui-warning-ink); font-weight: var(--ui-weight-semibold); }
.answer[data-wrong="worse"] { color: var(--ui-danger); }
ol { margin: var(--ui-space-3) 0 0; padding: 0 0 0 1.2em; display: grid; gap: var(--ui-space-1); color: var(--ui-ink-2); }
.late { color: var(--ui-danger); }
.edit { display: grid; gap: var(--ui-space-3); }
.acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
