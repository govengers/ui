<script setup lang="ts">
// The draft beside the version that is live, in the four numbers one weighs: right, asked, time, money. How many
// the live version by itself gets right is the sentence above and not said again.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useWords } from '../parts/words'
import { costOfTest, liveSetup, workingOf } from '../rules/tests'
import type { OpenTest } from './useTest'

const props = defineProps<{ shown: OpenTest }>()
const { t } = useI18n()
const { euro, number, took } = useWords()
const { alone, test, verdict, says, agent: open, published, set } = props.shown

const live = computed(() => test.value?.against ?? { ...workingOf(open.live.value ?? liveSetup(open.agent.value!)), version: open.agent.value!.live })
/** Beside a test that is not over, what it had before is not its own result. */
const head = computed(() => t(alone.value && (says.value === 'running' || says.value === 'stopped') ? 'agents.test.score.before' : 'agents.agent.version', { n: live.value.version }))
interface Row { key: string; before: string; after: string; better?: boolean | undefined }
const rows = computed<Row[]>(() => {
  const { value } = verdict
  const answered = value.of - value.missed
  const [then, now] = [costOfTest(live.value, answered), test.value ?? costOfTest(live.value, answered)]
  const done = says.value !== 'running' && says.value !== 'stopped'
  // As long as cases are missing nothing is called better or worse. To ask less is good only where it is right: that is said by the cases.
  const judged = done && says.value !== 'partial'
  const row = (key: string, before: number, after: number, words: (value: number) => string, more?: boolean): Row => ({ key, before: words(before), after: done ? words(after) : '', better: !judged || before === after || more === undefined ? undefined : after > before === more })
  return [
    ...(says.value === 'live' ? [] : [row('right', value.liveRight, value.right, (n) => t('agents.desk.of', { done: number(n), of: number(answered) }), true)]),
    ...(set.value?.measure === 'paid' ? [row('asks', value.liveAsked, value.asked, number)] : []),
    row('seconds', then.seconds, now.seconds, took, false),
    row('cost', then.cost, now.cost, euro, false),
  ]
})
</script>

<template>
  <table class="score">
    <caption>{{ t('agents.test.score.caption') }}</caption>
    <thead><tr><td /><th scope="col">{{ head }}</th><th v-if="!alone" scope="col">{{ t(published ? 'agents.agent.version' : 'agents.agent.draft', { n: test!.version }) }}</th></tr></thead>
    <tbody>
      <tr v-for="row in rows" :key="row.key">
        <th scope="row">{{ t(`agents.test.score.${row.key}`) }}</th>
        <td>{{ row.before }}</td>
        <td v-if="!alone" class="after" :data-better="row.better">{{ row.after }}<Icon v-if="row.better !== undefined" :name="row.better ? 'check' : 'triangle-exclamation-point'" size="sm" :label="t(row.better ? 'agents.test.score.better' : 'agents.test.score.worse')" /></td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.score { inline-size: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; }
caption { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
th, td { padding-block: var(--ui-space-2); text-align: end; white-space: nowrap; }
td { font-family: var(--ui-font-figures); }
thead th { padding-block-start: 0; color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
tbody th { text-align: start; font-weight: var(--ui-weight-normal); color: var(--ui-ink-2); white-space: normal; padding-inline-end: var(--ui-space-3); }
tbody tr { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
td + td, th + th:not(:only-child) { padding-inline-start: var(--ui-space-5); }
.after { font-weight: var(--ui-weight-semibold); }
.after > .ui-icon { margin-inline-start: var(--ui-space-1); vertical-align: -0.15em; }
.after[data-better="true"] > .ui-icon { color: var(--ui-success-ink); }
.after[data-better="false"] > .ui-icon { color: var(--ui-warning-ink); }
</style>
