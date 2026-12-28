<script setup lang="ts" generic="Item, Patch extends object">
// DetailForm: the edit form of one record over a useLiveForm result (D33): the page's Fields on a card, and
// the bar under them that says where the form stands. The bar comes with the first change and names it,
// jumps to what was refused, says when it was saved, and takes a discard back. What somebody else changes
// meanwhile shows at its field (LiveChanges). Leaving with unsaved edits asks here, in the page.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from '../../ActionBar/ActionBar.vue'
import Button from '../../Button/Button.vue'
import Card from '../../Card/Card.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { stillWaiting } from '../../focus'
import { ariaKeys, useShortcuts } from '../../shortcuts'
import LeaveDialog from '../LiveForm/LeaveDialog.vue'
import LiveChanges from '../LiveForm/LiveChanges.vue'
import { goTo } from '../LiveForm/controls'
import type { LiveFormState } from '../LiveForm/liveForm'
import FormState from './FormState.vue'

const props = withDefaults(defineProps<{
  form: LiveFormState<Item, Patch>
  /** The heading of the card. Without it there is no card: the slot brings its own. */
  title?: string | undefined
  description?: string | undefined
  /** The update call's name, the Save button's data-action (D23). */
  action: string
  saveLabel?: string | undefined
  /** How many fields the placeholder has while the record loads. */
  rows?: number | undefined
  /** The Fields are `row`s, with their names beside them: so is the placeholder. */
  row?: boolean | undefined
  /** The bar stays in view while there is something to save. `false` for a short form beside others. */
  sticky?: boolean | undefined
  /** How a value of somebody else reads, by field name: `{ country: (code) => formatCountry(code, locale) }`. */
  show?: Readonly<Record<string, (value: never) => string>> | undefined
}>(), { rows: 4, sticky: true })
const emit = defineEmits<{ saved: []; discarded: [] }>()
const slots = defineSlots<{
  /** The Fields. */
  default(scope: { fields: Patch; errors: Record<string, string> }): unknown
  /** In the bar, far from Save: delete. */
  danger?(): unknown
}>()

const { t } = useI18n()
const element = useTemplateRef<HTMLFormElement>('element')

// ---- Refused: which fields still are, in the order of the page ----
const refused = ref(false)
const wrong = ref<string[]>([])
function look(): void {
  const before = wrong.value.length
  const fields = refused.value ? [...element.value?.querySelectorAll('.ui-field[data-invalid]') ?? []] : []
  // Of a group the one that is wrong: "to", where "from" is right.
  const controls = fields.map((field) => field.querySelector('[aria-invalid="true"]:is([name], [data-field])') ?? field.querySelector('[name], [data-field]'))
  wrong.value = [...new Set(controls.map((control) => control?.getAttribute('name') ?? control?.getAttribute('data-field') ?? '').filter(Boolean))]
  if (before > 0 && wrong.value.length === 0) refused.value = false
}
/** By the browser before it was sent, or by the server. The Fields say it with the next drawing, which the observer sees; some said it before. */
function refuse(waiting: boolean): void {
  if (refused.value) return
  refused.value = true
  setTimeout(() => {
    look()
    // The Field has the focus already, but the browser scrolls to the control and leaves its label out.
    if (waiting && element.value && wrong.value[0]) goTo(element.value, wrong.value[0], 'instant')
  })
}
let watcher: MutationObserver | undefined
onMounted(() => {
  watcher = new MutationObserver(look)
  watcher.observe(element.value!, { subtree: true, attributeFilter: ['data-invalid'] })
})
onBeforeUnmount(() => watcher?.disconnect())

// ---- Save ----
const nothing = ref(false)
/** Save had to stop: a colleague's value is not decided on yet. */
const undecided = ref(false)
watch(() => props.form.conflicts.value, (open) => { if (open.length === 0) undecided.value = false })
/** The focus is in the bar. */
const reached = ref(false)
let pause: ReturnType<typeof setTimeout> | undefined
async function submit(): Promise<boolean> {
  if (props.form.saving.value) return props.form.save()
  if (!props.form.dirty.value) {
    nothing.value = true
    clearTimeout(pause)
    pause = setTimeout(() => (nothing.value = false), 2000)
    return true
  }
  forget()
  refused.value = false
  const about = props.form
  const waits = stillWaiting()
  const saved = await about.save(element.value)
  const waiting = waits()
  // Another form stands here by now: nothing of this one is said about it.
  if (about !== props.form) return false
  undecided.value = props.form.conflicts.value.length > 0
  if (saved) emit('saved')
  else if (Object.keys(props.form.errors).length > 0) refuse(waiting)
  return saved
}
useShortcuts(() => props.title ?? t('ui.save'), () => [
  { keys: 'mod+s', label: props.saveLabel ?? t('ui.save'), run: () => element.value?.requestSubmit(), inFields: true },
], { scope: element })

// ---- Discard, and its way back for 8 seconds, longer while somebody is about to press it ----
const discarded = ref(0)
let back: (() => void) | undefined
let offer: ReturnType<typeof setTimeout> | undefined
function forget(): void {
  clearTimeout(offer)
  discarded.value = 0
  back = undefined
}
const undoButton = (): HTMLElement | null | undefined => element.value?.querySelector<HTMLElement>('[data-undo]')
async function discard(): Promise<void> {
  forget()
  const count = props.form.touched.value.length
  back = props.form.reset()
  // Said, not done: what stands in a field and is no value goes, too.
  element.value?.dispatchEvent(new Event('reset', { bubbles: true }))
  discarded.value = count
  refused.value = false
  look()
  emit('discarded')
  const wait = (): void => {
    if (undoButton()?.matches(':hover, :focus-visible')) return void (offer = setTimeout(wait, 1000))
    const held = undoButton() === document.activeElement
    forget()
    if (held) void nextTick(() => element.value?.querySelector<HTMLElement>('[type="submit"]')?.focus({ preventScroll: true }))
  }
  offer = setTimeout(wait, 8000)
  // Discard is gone with what it discarded: the keyboard goes on where its way back stands.
  await nextTick()
  undoButton()?.focus({ preventScroll: true })
}
async function undo(): Promise<void> {
  back?.()
  forget()
  await nextTick()
  element.value?.querySelector<HTMLElement>('[type="submit"]')?.focus({ preventScroll: true })
}
watch(() => props.form.dirty.value, (edited) => {
  if (!edited) return
  forget()
  nothing.value = false
})
// Another record, in this form or with one of its own: what was said of the last one goes with it.
watch([() => props.form, () => props.form.loading.value], ([now, loading], [before]) => {
  if (now === before && !loading) return
  forget()
  refused.value = nothing.value = undecided.value = false
}, { flush: 'sync' })

onBeforeUnmount(() => {
  clearTimeout(pause)
  clearTimeout(offer)
})

const state = computed(() => {
  const { saving, saveError, error, dirty } = props.form
  return saving.value ? 'saving' : saveError.value || error.value || wrong.value.length > 0 ? 'error' : dirty.value || discarded.value > 0 ? 'dirty' : 'clean'
})
const failure = computed(() => {
  const code = (props.form.error.value as { code?: unknown } | undefined)?.code
  return code === 'not_found' ? 'not-found' as const : code === 'forbidden' ? 'no-access' as const : 'failed' as const
})
</script>

<template>
  <form ref="element" class="ui-detail-form" @submit.prevent="submit" @focusout="form.form.onFocusout" @invalid.capture="refuse(true)">
    <component :is="title ? Card : 'div'" v-bind="title ? { title, description, as: 'section' } : {}">
      <EmptyState v-if="form.error.value && form.item.value === undefined" :kind="failure">
        <template v-if="failure === 'failed'" #action><Button @click="form.retry()">{{ t('ui.retry') }}</Button></template>
      </EmptyState>
      <Skeleton v-else :loading="form.loading.value">
        <template #shape>
          <div class="ui-detail-form__fields" :data-row="row || undefined">
            <div v-for="nth in rows" :key="nth" class="ui-detail-form__shape"><Skeleton width="6rem" /><Skeleton shape="rect" height="var(--ui-control-h)" /></div>
          </div>
        </template>
        <div class="ui-detail-form__fields"><slot :fields="form.fields" :errors="form.errors" /></div>
      </Skeleton>
      <!-- Before the bar: a conflict of a field that has no place on the page stands here. -->
      <LiveChanges class="ui-detail-form__changes" :form="form" :show="show" />
      <ActionBar v-if="!form.error.value || form.item.value !== undefined" class="ui-detail-form__bar" :state="state" :sticky="sticky" @focusin="reached = true" @focusout="reached = false">
        <!-- Not before it is known what would be deleted. -->
        <template v-if="slots.danger && form.item.value !== undefined" #danger><slot name="danger" /></template>
        <template #lead><FormState :form="form" :element="element" :wrong="wrong" :discarded="discarded" :nothing="nothing" :undecided="undecided" :reached="reached" @undo="undo" /></template>
        <Button v-if="form.dirty.value" :disabled="form.saving.value" @click="discard">{{ t('ui.discard') }}</Button>
        <Button type="submit" :variant="form.dirty.value ? 'primary' : 'secondary'" :data-action="action" :disabled="form.loading.value" :loading="form.saving.value" :aria-keyshortcuts="ariaKeys('mod+s')">{{ saveLabel ?? t('ui.save') }}</Button>
      </ActionBar>
    </component>
    <LeaveDialog :form="form" :action="action" :save="submit" />
  </form>
</template>

<style scoped>
/* A form in parts has their names beside the fields: its own title stands above them, not in a third column. */
.ui-detail-form:has(.ui-form-section) { --ui-card-title: above; }
/* The bar says that nothing was saved. */
.ui-detail-form :deep(.ui-live-changes__stopped) { display: none; }
.ui-detail-form__changes { margin-block-start: var(--ui-space-4); }
/* The bar is the end of the card, whose padding it brings itself: over the fields it reaches from edge to edge. */
.ui-detail-form__bar { margin-block-start: var(--ui-space-1); }
.ui-detail-form :deep(.ui-card) .ui-detail-form__bar { --_pad: max(min(var(--ui-space-4), var(--ui-page-p)), var(--ui-card-p) * var(--ui-card-box)); margin-block-end: calc(-1 * var(--ui-space-3)); }
/* A container: a Field in a `row` asks how wide its column is, not how wide the screen. */
.ui-detail-form__fields { container-type: inline-size; display: flex; flex-direction: column; gap: var(--ui-space-4); }
/* A label and its control. */
.ui-detail-form__shape { display: grid; gap: var(--ui-space-1); font-size: var(--ui-text-sm); }
/* The columns of Field's `row`, and one above the other where that has no room for two. */
@media (min-width: 40rem) { [data-row] > .ui-detail-form__shape { grid-template-columns: var(--ui-field-label, minmax(0, 2fr)) minmax(0, 3fr); align-items: center; column-gap: var(--ui-space-5); } }
@container (max-width: 25rem) { [data-row] > .ui-detail-form__shape { grid-template-columns: minmax(0, 1fr); } }
</style>
