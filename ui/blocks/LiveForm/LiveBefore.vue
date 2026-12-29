<script setup lang="ts" generic="Item, Patch extends object">
// LiveBefore: at the end of the label of every field the person has changed stands what was there before,
// and a press puts it back, for this field alone. It takes no room of its own: nothing moves when it comes.
// LiveChanges brings it along.
import { nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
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

interface Place extends LiveChange { field: HTMLElement; host: HTMLElement; label: string; reading: string | undefined }
const places = shallowRef<Place[]>([])
const current = (name: string): unknown => (props.form.fields as Record<string, unknown>)[name]

/** Its place in the Field: behind the label, before the control. */
const hosts = new Set<HTMLElement>()
function hostIn(field: HTMLElement): HTMLElement {
  const there = field.querySelector<HTMLElement>(':scope > .ui-live-before-place')
  if (there) return there
  const host = document.createElement('span')
  host.className = 'ui-live-before-place'
  field.firstElementChild!.after(host)
  hosts.add(host)
  return host
}

function find(): void {
  const form = props.element()
  if (!form) return
  places.value = props.form.changes.value.flatMap(({ name, was }) => {
    const field = fieldOf(form, name)
    const own = props.show?.[name] as ((value: unknown) => string) | undefined
    const reading = own && was !== null && was !== undefined ? own(was) : readingOf(form, name, was, current(name), { t, locale: locale.value })
    return field ? [{ name, was, field, host: hostIn(field), label: labelOf(form, name), reading }] : []
  })
  enter()
}
/**
 * The field somebody is in. The Tab key goes from control to control past what stands here: nobody who fills in
 * a form stops at every field twice. Back from the control (Shift and Tab) it is the first stop.
 */
const inside = ref<string>()
/** Words that are cut, or have no room at all, are shown to the keyboard when it comes here, and under a finger by the first press: they say what the next one does. */
const opened = ref<string>()
function enter(): void {
  inside.value = places.value.find(({ field }) => field.contains(document.activeElement))?.name
  if (opened.value !== inside.value) opened.value = undefined
}
let form: HTMLFormElement | null = null
onMounted(() => {
  find()
  form = props.element()
  form?.addEventListener('focusin', enter)
})
onUnmounted(() => {
  form?.removeEventListener('focusin', enter)
  for (const host of hosts) host.remove()
})
watch(() => [props.form.changes.value, locale.value], find, { flush: 'post' })

const name = ({ label }: Place): string => t('ui.formPutBack', { field: label })
const words = ({ reading }: Place): string => (reading === undefined ? '' : reading === '' ? t('ui.formWasEmpty') : t('ui.formWas', { value: reading }))

/** Not all of it can be read. */
function isCut({ host }: Place): boolean {
  const text = host.querySelector<HTMLElement>('.ui-live-before__was')
  return !!text?.textContent && (text.clientWidth === 0 || text.scrollWidth > text.clientWidth)
}
function reach(event: FocusEvent, place: Place): void {
  if ((event.target as HTMLElement).matches(':focus-visible') && isCut(place)) opened.value = place.name
}
function press(place: Place): void {
  // A mouse rests on it and reads the title.
  if (opened.value !== place.name && matchMedia('(hover: none)').matches && isCut(place)) opened.value = place.name
  else void putBack(place)
}
async function putBack({ name, was }: Place): Promise<void> {
  typeOver(props.element(), name, was, current(name))
  props.form.take(name)
  await nextTick()
  focusAfter(props.element(), name)
}
</script>

<template>
  <Teleport v-for="place in places" :key="place.name" :to="place.host">
    <button type="button" :tabindex="place.name === inside ? undefined : -1" class="ui-live-before" :data-before="place.name" :data-opened="place.name === opened || undefined" :title="words(place) || name(place)" :aria-label="[name(place), words(place)].filter(Boolean).join('. ')" @focus="reach($event, place)" @blur="opened = undefined" @click="press(place)">
      <span class="ui-live-before__was">{{ words(place) }}</span><Icon name="undo-2" size="sm" />
    </button>
  </Teleport>
</template>

<!-- Not scoped: it stands in a Field and asks its label to leave it the rest of the line. -->
<style>
.ui-live-before-place { display: contents; }
.ui-field:has(> .ui-live-before-place > button) { position: relative; grid-template-columns: fit-content(calc(100% - var(--ui-icon-sm) - var(--ui-space-3))) minmax(0, 1fr); }
.ui-field:has(> .ui-live-before-place > button) > .ui-field__label { grid-column: 1; }
.ui-field:has(> .ui-live-before-place > button) .ui-field__room { justify-self: end; }
.ui-live-before-place > .ui-live-before { grid-area: 1 / 2; }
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
:is(fieldset.ui-field, .ui-field:has(> .ui-field__label.ui-visually-hidden)) > .ui-live-before-place > .ui-live-before { position: absolute; inset-block-end: 100%; inset-inline-end: 0; max-width: 60%; }
/* Not into a line of text that ends over the gap. */
.ui-field:has(> .ui-field__label.ui-visually-hidden) > .ui-live-before-place > .ui-live-before { height: var(--ui-space-4); margin-block-end: 0; }
@media (hover: hover) { .ui-live-before:hover { color: var(--ui-ink); } }
/* As high as a pointer needs it, upwards into the gap over the label: below it is the field somebody is typing in. A finger needs more. */
.ui-live-before::after { content: ""; position: absolute; inset: calc(100% - 1.5rem) 0 0; min-width: 1.5rem; }
@media (pointer: coarse) { .ui-live-before::after { inset-block-start: calc(100% - var(--ui-touch-min)); min-width: var(--ui-touch-min); } }
/* Opened by the keyboard or a finger: all of it, over the label. */
.ui-field:has(> .ui-live-before-place > [data-opened]) > .ui-field__label { opacity: 0; }
.ui-field > .ui-live-before-place > .ui-live-before[data-opened] { grid-column: 1 / -1; max-width: 100%; height: auto; color: var(--ui-ink); text-align: end; }
.ui-live-before[data-opened] > .ui-live-before__was { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; white-space: normal; overflow-wrap: anywhere; }
@media (min-width: 40rem) {
  /* The label is a column of its own there: the sign alone, on its line. */
  .ui-field[data-row]:has(> .ui-live-before-place > button) { grid-template-columns: var(--ui-field-label, minmax(0, 2fr)) minmax(0, 3fr); }
  .ui-field[data-row] > .ui-live-before-place > .ui-live-before { grid-area: 1 / 1; align-self: start; margin-block: calc((var(--ui-control-h) - 1lh) / 2) 0; }
  .ui-field[data-row] > .ui-live-before-place > .ui-live-before:not([data-opened]) > .ui-live-before__was { display: none; }
}
/* A wide screen, but a narrow column in it: the label stands above its field again (Field.vue), and this at the end of its line. */
@container (max-width: 25rem) {
  .ui-field[data-row]:has(> .ui-live-before-place > button) { grid-template-columns: fit-content(calc(100% - var(--ui-icon-sm) - var(--ui-space-3))) minmax(0, 1fr); }
  .ui-field[data-row]:has(> .ui-live-before-place > button) > .ui-field__label { grid-column: 1; }
  .ui-field[data-row] > .ui-live-before-place > .ui-live-before { grid-area: 1 / 2; align-self: end; margin-block: 0 var(--ui-space-1); }
  .ui-field[data-row] > .ui-live-before-place > .ui-live-before[data-opened] { grid-column: 1 / -1; }
  .ui-field[data-row] > .ui-live-before-place > .ui-live-before:not([data-opened]) > .ui-live-before__was { display: inline; }
}
@keyframes ui-live-before-in { from { opacity: 0; } }
</style>
