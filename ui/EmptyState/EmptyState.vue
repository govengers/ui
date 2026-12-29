<script setup lang="ts">
// EmptyState: what stands where content would stand, and the one next step. `kind` says why there is
// none: nothing was made yet, everything is done, nothing matches, it is not for this person, it did not load, it is gone.
// It stands at the edge where the content would begin, and brings no space of its own around it.
import { computed, nextTick, onBeforeUnmount, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { controlsIn, handFocusOn, useKeptFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'

type Kind = 'first-use' | 'all-clear' | 'filtered' | 'no-access' | 'failed' | 'not-found'

const props = withDefaults(defineProps<{
  kind?: Kind | undefined
  /** In the words of the application: "No invoices yet". Each kind has general words of its own. */
  title?: string | undefined
  /** One or two sentences: why, and what to do. */
  description?: string | undefined
  /** Only where it says something the title does not. */
  icon?: IconName | undefined
  /** What was searched for: the title names it. For `filtered`. */
  query?: string | undefined
  /** The filters that are set, in words ("Overdue", "Denmark"). For `filtered`. */
  filters?: readonly string[] | undefined
  /** It stands for the whole page: the title is the page's heading. */
  page?: boolean | undefined
}>(), { kind: 'filtered' })

defineSlots<{
  /** In place of `description`, for a link in the sentence. */
  default?: () => unknown
  /** The next step: one Button. */
  action?: () => unknown
  /** `first-use`: an example of what will stand here. Nothing in it can be pressed. */
  preview?: () => unknown
}>()

const { t, locale } = useI18n()
/** A pasted page of text is no name for what was searched. Cut in the middle: two searches often differ in their last word only. */
const searched = computed(() => {
  const words = [...props.query?.trim() ?? '']
  return words.length > 60 ? `${words.slice(0, 38).join('').trimEnd()}…${words.slice(-20).join('').trimStart()}` : words.join('')
})
const set = computed(() => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(props.filters ?? []))

const words = computed((): { title: string; text?: string } => {
  switch (props.kind) {
    case 'first-use': return { title: t('ui.emptyFirst') }
    case 'all-clear': return { title: t('ui.emptyClear') }
    case 'no-access': return { title: t('ui.forbidden'), text: t('ui.emptyForbiddenHint') }
    case 'failed': return { title: t('ui.emptyFailed'), text: t('ui.emptyFailedHint') }
    case 'not-found': return { title: t('ui.notFound'), text: t('ui.emptyNotFoundHint') }
    default: {
      if (searched.value) return { title: t('ui.emptyQuery', { query: searched.value }), text: set.value ? t('ui.emptyAlsoSet', { filters: set.value }) : t('ui.emptySpelling') }
      return set.value ? { title: t('ui.emptyFilters'), text: t('ui.emptySet', { filters: set.value }) } : { title: t('ui.noResults') }
    }
  }
})
/** General words of a kind go with its general title only: beside a title of the application's own they would say too much. */
const text = computed(() => props.description ?? (props.title === undefined || set.value ? words.value.text : undefined))
const signs: Partial<Record<Kind, IconName>> = { 'no-access': 'lock', failed: 'circle-exclamation-point' }
const sign = computed(() => props.icon ?? signs[props.kind])

// "Clear search" takes the piece away and itself with it, or makes way for "Clear filters": the focus
// goes to the rows that are back, or to the next step.
const root = useTemplateRef<HTMLElement>('root')
useKeptFocus(root, () => root.value && controlsIn(root.value)[0])
onBeforeUnmount(() => {
  const go = handFocusOn(root.value)
  if (go) void nextTick(go)
})
</script>

<template>
  <div ref="root" class="ui-empty-state" :data-kind="kind" :data-page="page || undefined">
    <div class="ui-empty-state__words" :role="kind === 'failed' ? 'alert' : undefined">
      <Icon v-if="sign" :name="sign" class="ui-empty-state__icon" />
      <component :is="page ? 'h1' : 'p'" class="ui-empty-state__title">{{ title ?? words.title }}</component>
      <div v-if="$slots.default || text" class="ui-empty-state__description"><slot>{{ text }}</slot></div>
      <!-- Off: while it is tried again the Button turns, and the failure would be read out once more. -->
      <div v-if="$slots.action" class="ui-empty-state__action" :aria-live="kind === 'failed' ? 'off' : undefined"><slot name="action" /></div>
    </div>
    <div v-if="$slots.preview" class="ui-empty-state__preview" aria-hidden="true" inert><slot name="preview" /></div>
  </div>
</template>

<style scoped>
/* In a box that is higher than both, an example under the words stays near them. */
.ui-empty-state { display: flex; flex-wrap: wrap; align-content: flex-start; align-items: flex-start; gap: var(--ui-space-6) var(--ui-space-10); text-align: start; color: var(--ui-ink); }
.ui-empty-state__words { flex: 1 1 18rem; min-width: 0; max-width: 34rem; display: grid; justify-items: start; gap: var(--ui-space-1) var(--ui-space-3); }
.ui-empty-state__words:has(> .ui-empty-state__icon) { grid-template-columns: auto minmax(0, 1fr); }
.ui-empty-state__words > :not(.ui-empty-state__icon) { grid-column: -2; min-width: 0; }
.ui-empty-state__title { font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); overflow-wrap: anywhere; text-wrap: balance; }
/* On the middle of the title's first line. */
.ui-empty-state__icon { margin-block-start: calc((1em * var(--ui-leading-tight) - var(--ui-icon-md)) / 2); color: var(--ui-muted); }
.ui-empty-state[data-kind="failed"] .ui-empty-state__icon { color: var(--ui-danger); }
.ui-empty-state__description { color: var(--ui-muted); font-size: var(--ui-text-sm); overflow-wrap: anywhere; text-wrap: pretty; }
.ui-empty-state__action { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-3); }

/* The first time somebody comes here this is the content, not a message about it. */
.ui-empty-state[data-kind="first-use"] .ui-empty-state__title { font-family: var(--ui-font-display); font-size: var(--ui-text-xl); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); }
.ui-empty-state[data-kind="first-use"] .ui-empty-state__description { color: var(--ui-ink-2); font-size: var(--ui-text-md); }
.ui-empty-state[data-kind="first-use"] .ui-empty-state__words { gap: var(--ui-space-2) var(--ui-space-3); }
/* An example is there to be read down to its last row, and is quieter than what is really there. Nothing in it takes a press. */
.ui-empty-state__preview { flex: 1 1 18rem; min-width: 0; color: var(--ui-muted); user-select: none; }

.ui-empty-state[data-page] { padding-block: var(--ui-space-8); }
.ui-empty-state[data-page] .ui-empty-state__title { font-family: var(--ui-font-display); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); }
.ui-empty-state[data-page] .ui-empty-state__description { font-size: var(--ui-text-md); }
.ui-empty-state[data-page] .ui-empty-state__icon { margin-block-start: calc((var(--ui-text-2xl) * var(--ui-leading-tight) - var(--ui-icon-md)) / 2); }

/* It takes the place of rows the person has just narrowed away. The other kinds come with the page. */
.ui-empty-state[data-kind="filtered"] { animation: ui-empty-state-in var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-empty-state-in { from { opacity: 0; translate: 0 var(--ui-travel-sm); } }
</style>
