<script setup lang="ts">
// The answer in one sentence, and under it what it would have meant for the last real request. While the test runs it counts and judges nothing.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ProgressBar from '../../../../../ui/ProgressBar/ProgressBar.vue'
import { useWords } from '../parts/words'
import { replayOf } from '../rules/replay'
import { sumOf } from '../rules/fares'
import { setupOf } from '../rules/tests'
import { useStore } from '../store'
import type { OpenTest } from './useTest'

const props = defineProps<{ shown: OpenTest }>()
const { t } = useI18n()
const { state } = useStore()
const { euro, time } = useWords()
const { alone, test, verdict, says, current, published, agent: open } = props.shown

const version = computed(() => test.value?.version ?? open.agent.value?.live ?? 0)
const sentence = computed(() => (published.value ? t('agents.test.verdict.published', { n: version.value }) : t(`agents.test.verdict.${says.value}`, { n: verdict.value.worse, version: version.value, done: verdict.value.tested, of: verdict.value.of, right: verdict.value.right || verdict.value.liveRight }, says.value === 'mixed' || says.value === 'worse' ? verdict.value.worse : 1)))
/** Why it gives no verdict: cases are missing, because somebody stopped or the model gave no answer. */
const unknown = computed(() => [
  ...(says.value === 'partial' ? [t('agents.test.missed', { n: verdict.value.missed }, verdict.value.missed)] : []),
  ...((says.value === 'partial' || says.value === 'stopped') && !alone.value ? [t('agents.test.stoppedText')] : []),
].join(' '))
/** The last real request once more: what a test of old cases means for next time. */
const real = computed(() => {
  if (open.agent.value === undefined || says.value === 'running' || (!published.value && (!current.value || open.stand.value === 'none'))) return ''
  const replay = replayOf(state.value, open.agent.value.id, setupOf(open.agent.value))
  if (replay === null || replay.alone.length === 0) return ''
  const guests = (lines: typeof replay.lines): string => lines.map((line) => line.guest).join(', ')
  const doubt = replay.alone.filter((line) => line.doubt !== null)
  return [
    t('agents.test.real.alone', { of: replay.lines.length, time: time(replay.request.askedAt), n: replay.alone.length, amount: euro(sumOf(replay.alone.map((line) => ({ ...line, choice: 'pay' as const })))) }, replay.alone.length),
    ...(doubt.length > 0 ? [t('agents.test.real.wrong', { guests: guests(doubt) }, doubt.length)] : []),
    ...(replay.left.length > 0 ? [t('agents.test.real.left', { guests: guests(replay.left) }, replay.left.length)] : []),
    ...(replay.asks.length > 0 ? [t('agents.test.real.asks', { guests: guests(replay.asks) }, replay.asks.length)] : []),
  ].join(' ')
})
</script>

<template>
  <section class="verdict">
    <h2 :aria-live="says === 'running' ? 'off' : 'polite'">{{ sentence }}</h2>
    <ProgressBar v-if="says === 'running'" class="run" :value="verdict.tested / verdict.of" :label="sentence" />
    <p v-if="unknown">{{ unknown }}</p>
    <p v-if="real">{{ real }}</p>
    <p v-if="!current && test" class="old">{{ t('agents.test.old') }}</p>
    <p v-if="says !== 'running' && verdict.fresh > 0" class="old">{{ t('agents.test.new', { n: verdict.fresh }, verdict.fresh) }}</p>
  </section>
</template>

<style scoped>
.verdict { display: grid; gap: var(--ui-space-2); }
h2 { margin: 0; font-family: var(--ui-font-display); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); line-height: var(--ui-leading-tight); font-variant-numeric: tabular-nums; text-wrap: balance; }
p { margin: 0; color: var(--ui-ink-2); max-inline-size: var(--ui-content-max); font-variant-numeric: tabular-nums; }
.run { max-inline-size: 28rem; }
.old { color: var(--ui-warning-ink); }
</style>
