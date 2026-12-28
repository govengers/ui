<script setup lang="ts" generic="Item, Patch extends object">
// FormState: where a form stands, in words, for the bar under it: what is changed, what is wrong or was
// changed by somebody else, each name a way to its field, why a save failed, and when the last one went
// through. One thing at a time, the most pressing.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import { formatTime } from '../../format'
import { errorText, isTemporary } from '../../submit'
import { controlOf, goTo, labelOf } from '../LiveForm/controls'
import type { LiveFormState } from '../LiveForm/liveForm'

const props = defineProps<{
  form: LiveFormState<Item, Patch>
  /** The <form>: the names of the fields are read from it. */
  element: HTMLFormElement | null
  /** The fields that were refused, by name. */
  wrong: readonly string[]
  /** How many edits were discarded just now. */
  discarded: number
  /** Save was pressed and there was nothing to save. */
  nothing: boolean
  /** Save was pressed over a conflict. */
  undecided: boolean
  /** The focus is in the bar. */
  reached: boolean
}>()
const emit = defineEmits<{ undo: [] }>()
const { t, locale } = useI18n()

/** As many names as stand on one line; the others are a press away. */
const most = 3
const all = ref(false)
const root = useTemplateRef<HTMLElement>('root')
const label = (name: string): string => (props.element ? labelOf(props.element, name) : name)
interface Say { kind: string; text: string; sign?: IconName; names?: readonly string[]; retry?: boolean }
const say = computed((): Say => {
  const { form, wrong, discarded, nothing, undecided } = props
  if (form.saving.value) return { kind: 'saving', text: t('ui.barSaving') }
  // First of all: what was discarded can only be brought back while this stands here, also of a record that is gone.
  if (discarded > 0) return { kind: 'discarded', text: [form.error.value && errorText(form.error.value, t), t('ui.formDiscarded', { n: discarded }, discarded)].filter(Boolean).join(' ') }
  // It was deleted, or is no longer ours to see, while somebody is still typing.
  if (form.error.value) return { kind: 'error', sign: 'circle-exclamation-point', text: errorText(form.error.value, t), retry: isTemporary(form.error.value) }
  if (form.saveError.value) return { kind: 'error', sign: 'circle-exclamation-point', text: errorText(form.saveError.value, t) }
  if (wrong.length > 0) return { kind: 'error', sign: 'circle-exclamation-point', text: t('ui.formCheck'), names: wrong }
  if (form.conflicts.value.length > 0) return { kind: 'both', sign: 'users', text: t(undecided ? 'ui.formDecide' : 'ui.formBoth'), names: form.conflicts.value.map(({ name }) => name) }
  if (form.dirty.value) return { kind: 'dirty', text: t('ui.formChanged'), names: form.touched.value }
  if (nothing) return { kind: 'nothing', text: t('ui.formNothing') }
  if (form.savedAt.value !== undefined) return { kind: 'saved', sign: 'check', text: t('ui.formSavedAt', { time: formatTime(form.savedAt.value, locale.value) }) }
  return { kind: 'clean', text: '' }
})

watch(() => say.value.kind, () => (all.value = false))
/** Presses on a name whose field has gone since it was drawn: it is drawn anew. */
const missed = ref(0)
/** "Name, Street and 2 more" in pieces: a name leads to its field, "2 more" to their names; what stands between them is said as the language does. */
const list = computed(() => {
  void missed.value
  const names = say.value.names ?? []
  const shown = all.value ? names : names.slice(0, most)
  const more = names.length - shown.length
  const words = [...shown.map(label), ...(more > 0 ? [t('ui.formMore', { n: more })] : [])]
  let at = 0
  return new Intl.ListFormat(locale.value).formatToParts(words).map(({ type, value }) => ({ value, act: type === 'literal' ? undefined : at < shown.length ? wayTo(shown[at++]!) : showAll }))
})
/** Its field, or the question about it; undefined while neither is on the page: then its name is only a word. */
const wayTo = (name: string): (() => void) | undefined => (props.element && !controlOf(props.element, name) && !askedAbout(name) ? undefined : go.bind(null, name))
const askedAbout = (name: string): HTMLElement | null | undefined => props.element?.querySelector<HTMLElement>(`[data-conflict="${CSS.escape(name)}"] button`)

async function showAll(): Promise<void> {
  all.value = true
  await nextTick()
  // Where "2 more" stood.
  root.value?.querySelectorAll<HTMLElement>('.ui-form-state__go')[most]?.focus({ preventScroll: true })
}
function go(name: string): void {
  if (!props.element) return
  if (!wayTo(name)) return void (missed.value += 1)
  goTo(props.element, name)
  askedAbout(name)?.focus({ preventScroll: true })
}
function retry(): void {
  props.form.retry()
  // The Button goes with the failure.
  props.element?.querySelector<HTMLElement>('[type="submit"]')?.focus({ preventScroll: true })
}
</script>

<template>
  <span ref="root" :key="say.kind" class="ui-form-state" :data-kind="say.kind">
    <Icon v-if="say.sign" :name="say.sign" size="sm" class="ui-form-state__sign" />
    <span class="ui-form-state__words">
      {{ say.text }}
      <!-- What is only changed is on nobody's way to Save: the Tab key passes it, and stops there on the way back from the Buttons. -->
      <template v-for="({ value, act }, at) in list" :key="at"><button v-if="act" type="button" class="ui-form-state__go" :tabindex="say.kind === 'dirty' && !reached ? -1 : undefined" @click="act">{{ value }}</button><template v-else>{{ value }}</template></template>
      <button v-if="say.retry" type="button" class="ui-form-state__go" @click="retry">{{ t('ui.retry') }}</button>
      <button v-if="say.kind === 'discarded'" type="button" class="ui-form-state__go" data-undo @click="emit('undo')">{{ t('ui.undo') }}</button>
    </span>
  </span>
</template>

<style scoped>
/* The line keeps its place while it says nothing: the first change must not move the page. */
.ui-form-state { display: flex; align-items: flex-start; gap: var(--ui-space-2); min-height: 1lh; animation: ui-form-state-in var(--ui-duration-fast) var(--ui-ease-out) backwards; }
.ui-form-state__words { min-width: 0; overflow-wrap: anywhere; text-wrap: pretty; }
.ui-form-state__sign { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.ui-form-state[data-kind="error"] { color: var(--ui-danger); }
.ui-form-state[data-kind="both"] > .ui-form-state__sign { color: var(--ui-warning-ink); }
.ui-form-state[data-kind="saved"], .ui-form-state[data-kind="nothing"] { color: var(--ui-muted); }
.ui-form-state[data-kind="saved"] > .ui-form-state__sign { color: var(--ui-success-ink); }
.ui-form-state__go { padding: 0; background: none; border: 0; border-radius: var(--ui-radius-sm); color: inherit; font-weight: var(--ui-weight-medium); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; text-align: start; }
.ui-form-state[data-kind="discarded"] .ui-form-state__go { color: var(--ui-link); }
/* A finger's height, more of it upwards: under the words stand the Buttons. Behind all of the words: on two lines a press on a name means that one. */
@media (pointer: coarse) {
  .ui-form-state__words { isolation: isolate; }
  .ui-form-state__go { position: relative; }
  .ui-form-state__go::after { content: ""; z-index: -1; position: absolute; inset-block: calc(100% + var(--ui-space-1) - var(--ui-touch-min)) calc(-1 * var(--ui-space-1)); inset-inline: min(0px, (100% - var(--ui-touch-min)) / 2); }
}
@keyframes ui-form-state-in { from { opacity: 0; translate: 0 var(--ui-travel-sm); } }
</style>
