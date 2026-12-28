<script setup lang="ts" generic="Item, Patch extends object">
// LiveBefore: at the end of the label of every field the person has changed stands what was there before,
// and a press puts it back, for this field alone. It takes no room of its own: nothing moves when it comes.
// LiveChanges brings it along.
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import { fieldOf, focusAfter, labelOf, readingOf, typeOver } from './controls'
import type { LiveChange, LiveFormState } from './liveForm'

const props = defineProps<{
  form: LiveFormState<Item, Patch>
  /** The <form>; the Fields are found in it by the `name` of their controls. */
  element: () => HTMLFormElement | null
  show?: Readonly<Record<string, (value: never) => string>> | undefined
}>()
const { t, locale } = useI18n()

interface Place extends LiveChange { field: HTMLElement; label: string; reading: string | undefined }
const places = shallowRef<Place[]>([])
const current = (name: string): unknown => (props.form.fields as Record<string, unknown>)[name]

function find(): void {
  const form = props.element()
  if (!form) return
  places.value = props.form.changes.value.flatMap(({ name, was }) => {
    const field = fieldOf(form, name)
    const own = props.show?.[name] as ((value: unknown) => string) | undefined
    const reading = own && was !== null && was !== undefined ? own(was) : readingOf(form, name, was, current(name), { t, locale: locale.value })
    return field ? [{ name, was, field, label: labelOf(form, name), reading }] : []
  })
  const held = document.activeElement
  if (held && form.contains(held)) enter({ target: held } as unknown as Event)
}
/**
 * The field somebody is in. From there the Tab key goes on to the next field, past what stood here: nobody
 * who fills in a form stops at every field twice. On the way back (Shift and Tab) it is a stop.
 */
const inside = ref<string>()
const enter = ({ target }: Event): void => void (inside.value = places.value.find(({ field }) => field.contains(target as Node))?.name)
let form: HTMLFormElement | null = null
onMounted(() => {
  find()
  form = props.element()
  form?.addEventListener('focusin', enter)
})
onBeforeUnmount(() => form?.removeEventListener('focusin', enter))
watch(() => [props.form.changes.value, locale.value], find, { flush: 'post' })

const name = ({ label }: Place): string => t('ui.formPutBack', { field: label })
const words = ({ reading }: Place): string => (reading === undefined ? '' : reading === '' ? t('ui.formWasEmpty') : t('ui.formWas', { value: reading }))

async function putBack({ name, was }: Place): Promise<void> {
  typeOver(props.element(), name, was, current(name))
  props.form.take(name)
  await nextTick()
  focusAfter(props.element(), name)
}
</script>

<template>
  <Teleport v-for="place in places" :key="place.name" :to="place.field">
    <button type="button" :tabindex="place.name === inside ? -1 : undefined" class="ui-live-before" :data-before="place.name" :title="words(place) || name(place)" :aria-label="[name(place), words(place)].filter(Boolean).join('. ')" @click="putBack(place)">
      <span class="ui-live-before__was">{{ words(place) }}</span><Icon name="undo-2" size="sm" />
    </button>
  </Teleport>
</template>

<!-- Not scoped: it stands in a Field and asks its label to leave it the rest of the line. -->
<style>
.ui-field:has(> button.ui-live-before) { position: relative; grid-template-columns: fit-content(calc(100% - var(--ui-icon-sm) - var(--ui-space-3))) minmax(0, 1fr); }
.ui-field:has(> button.ui-live-before) > .ui-field__label { grid-column: 1; }
.ui-field:has(> button.ui-live-before) .ui-field__room { justify-self: end; }
.ui-field > button.ui-live-before { grid-area: 1 / 2; }
.ui-live-before {
  position: relative;
  align-self: end;
  justify-self: end;
  display: flex;
  align-items: center;
  gap: var(--ui-space-1);
  /* Under 4.5rem there is no word to read: the sign alone. */
  max-width: max(var(--ui-icon-sm) + var(--ui-space-1), min(100%, (100% - 4.5rem) * 999));
  height: calc(var(--ui-text-sm) * var(--ui-leading));
  margin-block-end: var(--ui-space-1);
  padding: 0;
  background: none;
  border: 0;
  border-radius: var(--ui-radius-sm);
  color: var(--ui-muted);
  font-size: var(--ui-text-xs);
  animation: ui-live-before-in var(--ui-duration-fast) var(--ui-ease-out) backwards;
}
.ui-live-before__was { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-live-before .ui-icon { flex: none; }
/* A legend is no part of the grid, which begins under it; a label that is not seen has no line. In the gap above, then. */
:is(fieldset.ui-field, .ui-field:has(> .ui-field__label.ui-visually-hidden)) > .ui-live-before { position: absolute; inset-block-end: 100%; inset-inline-end: 0; max-width: 60%; }
/* Not into a line of text that ends over the gap. */
.ui-field:has(> .ui-field__label.ui-visually-hidden) > .ui-live-before { height: var(--ui-space-4); margin-block-end: 0; }
@media (hover: hover) { .ui-live-before:hover { color: var(--ui-ink); } }
/* A finger's height upwards, into the gap over the label: below it is the field somebody is typing in. */
@media (pointer: coarse) { .ui-live-before::after { content: ""; position: absolute; inset: calc(100% - var(--ui-touch-min)) 0 0; min-width: var(--ui-touch-min); } }
@media (min-width: 40rem) {
  /* The label is a column of its own there: the sign alone, on its line. */
  .ui-field[data-row]:has(> button.ui-live-before) { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); }
  .ui-field[data-row] > button.ui-live-before { grid-area: 1 / 1; align-self: start; margin-block: calc((var(--ui-control-h) - 1lh) / 2) 0; }
  .ui-field[data-row] > .ui-live-before > .ui-live-before__was { display: none; }
}
@keyframes ui-live-before-in { from { opacity: 0; } }
</style>
