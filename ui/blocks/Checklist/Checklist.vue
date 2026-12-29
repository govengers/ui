<script setup lang="ts">
// Checklist: what has to be so before one can go on, or the plan of somebody at work. What needs a
// person stands open with the way to settle it; what was fine from the start is one line that opens.
import { computed, nextTick, reactive, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import CheckRow from './CheckRow.vue'
import { groupsOf, signs, standing, words, type Check } from './checklist'

const props = defineProps<{
  checks: readonly Check[]
  /** What the list is for: "Before you file". */
  title: string
  /** Steps that somebody takes one after the other: all of them stay, in their order. */
  plan?: boolean | undefined
  /** One line with where it stands; a press opens the list. */
  compact?: boolean | undefined
  loading?: boolean | undefined
  /** Why the checks could not be read, as a sentence: until they are, nobody goes on. */
  error?: string | undefined
}>()
const emit = defineEmits<{
  /** The Button of a check without `to`. */
  settle: [key: string]
  /** A person ticked, or unticked, one of theirs. */
  tick: [key: string, done: boolean]
  /** The Button beside the `error`. */
  retry: []
}>()
defineSlots<{
  /** Under the words of a check: the lines that differ, a comparison. */
  detail?: (scope: { check: Check }) => unknown
  /** At the end of a check without an action: a Menu that moves a step of a plan. */
  end?: (scope: { check: Check }) => unknown
}>()

const { t } = useI18n()
const id = useId()
const root = ref<HTMLElement | null>(null)
const stand = computed(() => standing(props.checks))
/** Nothing is left to settle, and nothing was passed either. */
const onlySkipped = computed(() => props.checks.length > 0 && stand.value.total === 0)
/** Also `error=""`, what useSubmit has while nothing is wrong, is no error. */
const failed = computed(() => Boolean(props.error))
/** Read for the first time: there is nothing to show yet. Read again, what was there stays, and nobody goes on until it is known. */
const blank = computed(() => props.loading && props.checks.length === 0)
/** The state of the compact line. */
const now = computed(() => (props.loading ? 'running' : failed.value ? 'failed' : stand.value.current?.state ?? (onlySkipped.value ? 'skipped' : 'done')))

// What is settled while one looks at it keeps its place and gets its tick; only what was fine when it
// came is folded away. So nothing moves under the reader. Another title is another list.
const seen = reactive(new Set<string>())
/** The person wanted to go on, and something was in the way: the count says so until nothing is. */
const stopped = ref(false)
/** The check the person was taken to, for as long as they are there. */
const sent = ref<string>()
watch(() => [props.title, props.checks] as const, ([title, checks], before) => {
  if (before && before[0] !== title) {
    seen.clear()
    stopped.value = false
    sent.value = undefined
  }
  for (const { key, state, manual } of checks) if (manual || (state !== 'done' && state !== 'skipped')) seen.add(key)
}, { immediate: true, deep: true })
const groups = computed(() => {
  if (props.plan) return [{ name: undefined, shown: props.checks, passed: [], said: '' }]
  return groupsOf(props.checks).map(({ name, checks }) => {
    const passed = checks.filter(({ key }) => !seen.has(key))
    return { name, passed, shown: checks.filter(({ key }) => seen.has(key)), said: folded(passed, name === undefined && passed.length === props.checks.length) }
  })
})
/** The line over what was fine from the start; `all` when nothing else is there. What was left out has passed nothing. */
function folded(checks: readonly Check[], all: boolean): string {
  const skipped = checks.filter(({ state }) => state === 'skipped').length
  const done = checks.length - skipped
  return [
    done > 0 && t(all && skipped === 0 ? 'ui.checksAllPassed' : 'ui.checksPassed', { n: done }, done),
    skipped > 0 && t('ui.checksSkipped', { n: skipped }, skipped),
  ].filter(Boolean).join(', ')
}
/** A plan says how far it is; before something final one asks whether one can go on. */
const count = computed(() => {
  if (props.loading) return t('ui.checksLoading')
  const { done, total, blocking, warnings } = stand.value
  if (onlySkipped.value) return folded(props.checks, true)
  if (props.plan) return t('ui.doneOf', { done, total })
  if (blocking.length > 0) return t('ui.checksLeft', { n: blocking.length }, blocking.length)
  // A warning lets everybody through, but is no reason to say that all is well.
  return warnings > 0 ? t('ui.checksWarnings', { n: warnings }, warnings) : t('ui.checksReady')
})
/** After it, and never part of what holds one up. */
const besides = computed(() => (props.loading || props.plan || stand.value.warnings === 0 || stand.value.blocking.length === 0 ? '' : `, ${t('ui.checksWarnings', { n: stand.value.warnings }, stand.value.warnings)}`))
/** All was well when it came: the folded line says so already. */
const quiet = computed(() => (props.loading ? props.plan : failed.value || props.checks.length === 0 || (!props.compact && groups.value.length === 1 && groups.value[0]!.shown.length === 0)))
const inTheWay = computed(() => props.loading || failed.value || stand.value.blocking.length > 0)
watch(inTheWay, (now) => { if (!now) stopped.value = false })

/** Says aloud what was settled or went wrong while one was here; a plan is told by its Activity. */
const news = ref('')
watch(() => props.checks.map(({ key, state }) => [key, state] as const), (_, before) => {
  const old = new Map(before)
  const moved = props.checks.filter(({ key, state, manual }) => !manual && old.has(key) && old.get(key) !== state && (state === 'done' || state === 'failed'))
  if (!props.plan && moved.length > 0) news.value = [...moved.map(({ label, state }) => `${label}: ${t(state === 'done' ? 'ui.done' : 'ui.checkFailed')}`), count.value + besides.value].join('. ')
})

/** A box that was asked for keeps its sentence until it is ticked. */
function leave(check: Check): void {
  if (!check.manual && sent.value === check.key) sent.value = undefined
}
/** In sight it stays where it is; what lies outside, or under a toast on a phone, comes to the middle. */
function show(row: HTMLElement): void {
  const { left, top, width, height } = row.getBoundingClientRect()
  const seen = row.contains(document.elementFromPoint?.(left + width / 2, top + height / 2) ?? null)
  row.scrollIntoView({ block: seen ? 'nearest' : 'center' })
}
/** Takes the person to the first thing that stands in the way; false when nothing does. What is not known yet does. */
async function toFirst(): Promise<boolean> {
  stopped.value = inTheWay.value
  if (!stopped.value) return false
  root.value?.querySelector('details[data-compact]')?.setAttribute('open', '')
  // Under an error the checks of before are not in sight.
  const first = !failed.value ? stand.value.blocking[0] : undefined
  if (props.loading || !first) {
    news.value = props.loading ? count.value : ''
    root.value?.querySelector<HTMLElement>('.ui-checklist__error button')?.focus()
    root.value?.scrollIntoView({ block: 'nearest' })
    return true
  }
  sent.value = first.key
  await nextTick()
  const row = [...root.value?.querySelectorAll<HTMLElement>('[data-check]') ?? []].find(({ dataset }) => dataset['check'] === first.key)
  const target = first.manual ? row?.querySelector('input') : row
  target?.focus({ preventScroll: true })
  if (row) show(row)
  return true
}
defineExpose({ toFirst })
</script>

<template>
  <div ref="root" class="ui-checklist" role="group" :aria-labelledby="`${id}-title`" :aria-busy="loading || undefined">
    <component :is="compact ? 'details' : 'div'" :data-compact="compact || undefined" class="ui-checklist__all">
      <component :is="compact ? 'summary' : 'div'" class="ui-checklist__head">
        <template v-if="compact">
          <span :id="`${id}-title`" class="ui-visually-hidden">{{ title }}</span>
          <Icon :name="signs[now]" :label="t(words[now])" :busy="now === 'running'" class="ui-checklist__sign" :data-state="now" />
          <!-- Unfolded, the step stands in the list; what the list is about takes its place. -->
          <span class="ui-checklist__now" data-folded>{{ blank || failed ? title : stand.current?.label ?? title }}</span>
          <span class="ui-checklist__now" data-unfolded aria-hidden="true">{{ title }}</span>
        </template>
        <p v-else :id="`${id}-title`" class="ui-checklist__title">{{ title }}</p>
        <span v-if="!quiet" class="ui-checklist__count"><span :data-stopped="stopped || undefined">{{ count }}</span>{{ besides }}</span>
        <Icon v-if="compact" name="chevron-down" size="sm" class="ui-checklist__more" />
      </component>

      <Banner v-if="failed" variant="danger" class="ui-checklist__error">
        {{ error }}
        <template #action><Button size="sm" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></template>
      </Banner>
      <div v-else-if="blank" class="ui-checklist__list"><div v-for="width in ['60%', '75%', '45%']" :key="width" class="ui-checklist__loading"><Skeleton shape="circle" width="1.25rem" /><Skeleton :width="width" /></div></div>
      <template v-for="{ name, shown, passed, said } in blank || failed ? [] : groups" :key="name ?? ''">
        <p v-if="name && shown.length > 0" class="ui-checklist__group">{{ name }}</p>
        <component :is="plan ? 'ol' : 'ul'" v-if="shown.length > 0" class="ui-checklist__list" :aria-label="name">
          <CheckRow v-for="check in shown" :key="check.key" :check="check" :sent="sent === check.key" @left="leave(check)" @settle="emit('settle', check.key)" @tick="(done) => emit('tick', check.key, done)">
            <template v-if="$slots.detail" #detail><slot name="detail" :check="check" /></template>
            <template v-if="$slots.end" #end><slot name="end" :check="check" /></template>
          </CheckRow>
        </component>
        <details v-if="passed.length > 0" class="ui-checklist__passed">
          <!-- A group that is fine is one line with its name. -->
          <summary><Icon :name="signs[passed.some(({ state }) => state === 'done') ? 'done' : 'skipped']" class="ui-checklist__sign" :data-state="passed.some(({ state }) => state === 'done') ? 'done' : 'skipped'" /><span v-if="name && shown.length === 0" class="ui-checklist__group">{{ name }}</span><span>{{ said }}</span><Icon name="chevron-down" size="sm" class="ui-checklist__more" /></summary>
          <ul class="ui-checklist__list">
            <CheckRow v-for="check in passed" :key="check.key" :check="check"><template v-if="$slots.detail" #detail><slot name="detail" :check="check" /></template></CheckRow>
          </ul>
        </details>
      </template>
    </component>
    <p class="ui-visually-hidden" role="status">{{ news }}</p>
  </div>
</template>

<style scoped>
.ui-checklist { container-type: inline-size; color: var(--ui-ink); font-size: var(--ui-text-sm); overflow-wrap: break-word; }
.ui-checklist__all { display: grid; gap: var(--ui-space-3); }
div.ui-checklist__head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--ui-space-1) var(--ui-space-4); margin-block-end: var(--ui-space-2); }
.ui-checklist__title { font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); text-wrap: balance; }
.ui-checklist__count { flex: none; color: var(--ui-muted); font-variant-numeric: tabular-nums; }
/* Why the press that should have ended it did nothing. */
.ui-checklist__count > [data-stopped] { color: var(--ui-danger); font-weight: var(--ui-weight-semibold); }
.ui-checklist__error { border-radius: var(--ui-radius-control); }
/* Nearer to its own checks than to the group before it. */
.ui-checklist__group { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
:not(.ui-checklist__head) + p.ui-checklist__group { margin-block-start: var(--ui-space-3); }
/* Large text on a phone: the count under the words, which are not broken inside for it. */
@container (max-width: 17rem) {
  div.ui-checklist__head { flex-wrap: wrap; }
  summary.ui-checklist__head { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; row-gap: 0; }
  summary.ui-checklist__head > .ui-checklist__count { grid-area: 2 / 2; }
  summary.ui-checklist__head > .ui-checklist__more { grid-area: 1 / 3; }
}
.ui-checklist__loading { display: flex; align-items: center; gap: var(--ui-space-3); min-height: 1lh; }
.ui-checklist__list { display: grid; gap: var(--ui-space-3); margin: 0; padding: 0; list-style: none; }

.ui-checklist__sign { flex: none; width: 1.25rem; color: var(--ui-border-strong); }
.ui-checklist__sign[data-state="done"] { color: var(--ui-success-ink); }
.ui-checklist__sign[data-state="failed"] { color: var(--ui-danger); }
.ui-checklist__sign[data-state="warning"] { color: var(--ui-warning-ink); }
.ui-checklist__sign[data-state="running"] { color: var(--ui-ink); }

summary { display: flex; align-items: center; gap: var(--ui-space-3); min-height: 1.5rem; border-radius: var(--ui-radius-control); list-style: none; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
.ui-checklist__passed > summary { color: var(--ui-ink-2); }
.ui-checklist__more { flex: none; color: var(--ui-muted); transition: rotate var(--ui-duration-move) var(--ui-ease); }
details[open] > summary > .ui-checklist__more { rotate: 180deg; }
.ui-checklist__now { flex: 1; min-width: 0; font-weight: var(--ui-weight-medium); }
details[open] > summary > [data-folded], details:not([open]) > summary > [data-unfolded] { display: none; }
@media (hover: hover) { summary:hover, summary:hover > .ui-checklist__more { color: var(--ui-ink); } }
@media (pointer: coarse) { summary { min-height: var(--ui-touch-min); } }
details[open] > .ui-checklist__list { padding-block-start: var(--ui-space-3); animation: ui-checklist-open var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-checklist-open { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
</style>
