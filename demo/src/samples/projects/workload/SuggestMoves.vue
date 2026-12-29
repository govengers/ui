<script setup lang="ts">
// Moves after which nobody has more than fits, under the grid that draws them already, in the
// place of what is not planned; on a phone a Sheet. Nothing is saved before "Apply"; what one does not
// want is unticked, and grid and heading count again.
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import CheckboxGroup from '../../../../../ui/Checkbox/CheckboxGroup.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useDirectory } from '../directory'
import type { Issue } from '../model'
import type { Move } from '../rules/load'
import { useWords } from '../words'

const props = defineProps<{ moves: readonly { move: Move; issue: Issue }[]; loading?: boolean; /** Why there is none to be read. */ error?: string | undefined; /** What the plan looks like after them, in the words of the heading. */ then: string; /** There is room for it under the grid. */ wide: boolean; apply: (moves: readonly Move[]) => Promise<unknown> }>()
/** The issues whose move is ticked. */
const picked = defineModel<string[]>({ required: true })
const emit = defineEmits<{ close: []; retry: [] }>()
const { t } = useI18n()
const words = useWords()
const { firstNameOf } = useDirectory()
const title = useId()

const options = computed(() => props.moves.map(({ move, issue }) => ({
  value: issue.id, label: `${issue.id} ${issue.title}`,
  description: move.person === issue.assignee
    ? t('projects.workload.wait', { days: words.days(issue.estimate ?? 0), name: firstNameOf(move.person), week: words.week(move.week), was: words.week(issue.week!) })
    : t('projects.workload.give', { days: words.days(issue.estimate ?? 0), from: firstNameOf(issue.assignee), to: firstNameOf(move.person), week: words.week(move.week) }),
})))
const chosen = computed(() => props.moves.filter(({ issue }) => picked.value.includes(issue.id)).map(({ move }) => move))
const { submit, busy, error: refused } = useSubmit(async () => {
  await props.apply(chosen.value)
  emit('close')
})
/** A toast stands above it (Toast.md): what it covers is what one decides on. */
const box = useTemplateRef<HTMLElement>('box')
/** What was sent is not changed any more, and not put away before the answer. */
const leave = (): void => { if (!busy.value) emit('close') }
const lift = (px: number): void => document.documentElement.style.setProperty('--ui-toast-lift', `${px}px`)
onMounted(() => { if (props.wide) lift(box.value?.offsetHeight ?? 0) })
onBeforeUnmount(() => lift(0))
const frame = computed(() => (props.wide
  ? { is: 'section', attributes: { 'aria-labelledby': title } }
  : { is: Sheet, attributes: { 'modelValue': true, 'title': t('projects.workload.suggested'), 'description': t('projects.workload.rule'), 'busy': busy.value, 'onUpdate:modelValue': leave } }))
</script>

<template>
  <component :is="frame.is" ref="box" v-bind="frame.attributes" class="suggested" :data-wide="wide || undefined" @keydown.esc="wide && leave()">
    <header v-if="wide"><h2 :id="title">{{ t('projects.workload.suggested') }}</h2><p class="rule">{{ t('projects.workload.rule') }}</p></header>
    <CheckboxGroup v-if="moves.length > 0" v-model="picked" class="moves" name="moves" role="group" :aria-label="t('projects.workload.suggested')" size="sm" :options="options" :disabled="busy" />
    <Banner v-else-if="error" variant="danger">{{ error }}<template #action><Button size="sm" @click="$emit('retry')">{{ t('ui.retry') }}</Button></template></Banner>
    <Skeleton v-else-if="loading" :lines="2" />
    <p v-else>{{ t('projects.workload.none') }}</p>
    <!-- The heading over the grid says it already, where that can be seen: there it is for who listens. -->
    <p class="then" :class="{ 'ui-visually-hidden': wide }" aria-live="polite">{{ moves.length > 0 ? then : '' }}</p>
    <p v-if="refused" role="alert" class="error">{{ refused }}</p>
    <div class="acts">
      <Button v-if="moves.length > 0" variant="primary" data-action="applyPlan" :loading="busy" :disabled="chosen.length === 0" @click="submit">{{ t('projects.workload.apply', { n: chosen.length }, chosen.length) }}</Button>
      <Button variant="ghost" :disabled="busy" @click="$emit('close')">{{ t('projects.workload.discard') }}</Button>
    </div>
  </component>
</template>

<style scoped>
.suggested { font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.rule { color: var(--ui-muted); }
.then { font-weight: var(--ui-weight-semibold); }
.error { color: var(--ui-danger); }
.acts { display: flex; gap: var(--ui-space-2); }
.suggested:not([data-wide]) :is(.then, .error, .acts) { margin-block-start: var(--ui-space-4); }

/* Under the grid: what it is and why, the Buttons at the end of the same line, the moves side by side. */
.suggested[data-wide] { flex: none; display: grid; grid-template: "head acts" auto "moves moves" auto / minmax(0, 1fr) auto; align-items: start; gap: var(--ui-space-3) var(--ui-space-5); max-block-size: 50%; overflow-y: auto; padding: var(--ui-space-4) var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-border); background: var(--ui-surface); }
header { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); }
h2 { font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
[data-wide] > .acts { grid-area: acts; flex-direction: row-reverse; }
[data-wide] > :is(.moves, .error, p, .ui-banner, .ui-skeleton) { grid-column: 1 / -1; }
[data-wide] > .moves { display: grid; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr)); gap: var(--ui-space-2) var(--ui-space-5); }
</style>
