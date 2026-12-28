<script setup lang="ts" generic="Item, Patch extends object">
// FormState: where a form stands, in words, for the bar under it: what is changed, what is wrong or was
// changed by somebody else, each name a way to its field, why a save failed, and when the last one went
// through. One thing at a time, the most pressing.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import { formatTime } from '../../format'
import { errorText } from '../../submit'
import { goTo, labelOf } from '../LiveForm/controls'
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
}>()
const emit = defineEmits<{ undo: [] }>()
const { t, locale } = useI18n()

const label = (name: string): string => (props.element ? labelOf(props.element, name) : name)
const changed = computed(() => {
  const names = props.form.touched.value.map(label)
  const list = names.length > 3 ? t('ui.namesMore', { names: names.slice(0, 2).join(', '), n: names.length - 2 }) : new Intl.ListFormat(locale.value).format(names)
  return t('ui.formChanged', { names: list })
})

interface Say { kind: string; text: string; sign?: IconName; names?: readonly string[] }
const say = computed((): Say => {
  const { form, wrong, discarded, nothing } = props
  if (form.saving.value) return { kind: 'saving', text: t('ui.barSaving') }
  if (form.saveError.value) return { kind: 'error', sign: 'circle-exclamation-point', text: errorText(form.saveError.value, t) }
  // One wrong field has the focus and says it itself.
  if (wrong.length === 1) return { kind: 'error', sign: 'circle-exclamation-point', text: t('ui.barFailed') }
  if (wrong.length > 1) return { kind: 'error', sign: 'circle-exclamation-point', text: t('ui.formCheck'), names: wrong }
  if (form.conflicts.value.length > 0) return { kind: 'both', sign: 'users', text: t('ui.formBoth'), names: form.conflicts.value.map(({ name }) => name) }
  if (discarded > 0) return { kind: 'discarded', text: t('ui.formDiscarded', { n: discarded }, discarded) }
  if (form.dirty.value) return { kind: 'dirty', text: changed.value }
  if (nothing) return { kind: 'nothing', text: t('ui.formNothing') }
  if (form.savedAt.value !== undefined) return { kind: 'saved', sign: 'check', text: t('ui.formSavedAt', { time: formatTime(form.savedAt.value, locale.value) }) }
  return { kind: 'clean', text: '' }
})

function go(name: string): void {
  if (!props.element) return
  goTo(props.element, name)
  props.element.querySelector<HTMLElement>(`[data-conflict="${CSS.escape(name)}"] button`)?.focus({ preventScroll: true })
}
</script>

<template>
  <span :key="say.kind" class="ui-form-state" :data-kind="say.kind">
    <Icon v-if="say.sign" :name="say.sign" size="sm" class="ui-form-state__sign" />
    <span class="ui-form-state__words">
      <span>{{ say.text }}</span>
      <button v-for="name in say.names" :key="name" type="button" class="ui-form-state__go" @click="go(name)">{{ label(name) }}</button>
      <button v-if="say.kind === 'discarded'" type="button" class="ui-form-state__go" data-undo @click="emit('undo')">{{ t('ui.undo') }}</button>
    </span>
  </span>
</template>

<style scoped>
/* The line keeps its place while it says nothing: the first change must not move the page. */
.ui-form-state { display: flex; align-items: flex-start; gap: var(--ui-space-2); min-height: 1lh; animation: ui-form-state-in var(--ui-duration-fast) var(--ui-ease-out) backwards; }
.ui-form-state__words { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-2); min-width: 0; overflow-wrap: anywhere; text-wrap: pretty; }
.ui-form-state__sign { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.ui-form-state[data-kind="error"] { color: var(--ui-danger); }
.ui-form-state[data-kind="both"] > .ui-form-state__sign { color: var(--ui-warning-ink); }
.ui-form-state[data-kind="saved"], .ui-form-state[data-kind="nothing"] { color: var(--ui-muted); }
.ui-form-state[data-kind="saved"] > .ui-form-state__sign { color: var(--ui-success-ink); }
.ui-form-state__go { padding: 0; background: none; border: 0; border-radius: var(--ui-radius-sm); color: inherit; font-weight: var(--ui-weight-medium); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; text-align: start; }
.ui-form-state[data-kind="discarded"] .ui-form-state__go { color: var(--ui-accent); }
/* A finger's height, taken out of the lines around it. */
@media (pointer: coarse) {
  .ui-form-state__go { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); }
}
@keyframes ui-form-state-in { from { opacity: 0; translate: 0 var(--ui-travel-sm); } }
</style>
