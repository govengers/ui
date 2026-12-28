<script setup lang="ts" generic="Item, Patch extends object">
// LiveChanges: what is changed in this form, at the field it is about. Put it anywhere in the <form>. A
// field the person has changed says what stood there (LiveBefore). One that somebody else changed takes
// the new value and is tinted for a moment. Where both did, the other value stands under the person's
// own, with a Button for each.
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { fieldOf, focusAfter, labelOf, readingOf, typeOver } from './controls'
import LiveBefore from './LiveBefore.vue'
import type { LiveConflict, LiveFormState } from './liveForm'

const props = defineProps<{
  form: LiveFormState<Item, Patch>
  /** How a value reads for a person, by field name, where it is not the text itself: a code, cents, an id. */
  show?: Readonly<Record<string, (value: never) => string>> | undefined
}>()

const { t, locale } = useI18n()
const id = useId()
const root = useTemplateRef<HTMLElement>('root')
const formElement = (): HTMLFormElement | null => root.value?.closest('form') ?? null
const current = (name: string): unknown => (props.form.fields as Record<string, unknown>)[name]

interface Place extends LiveConflict { field: HTMLElement | null; label: string; value: string; lead: string }
const places = shallowRef<Place[]>([])
/** Read out when a conflict comes, not while it stands there. */
const said = ref('')

/** Not one that is folded away or taken off the page: Save stops for a question somebody has to see. */
const seen = (field: HTMLElement | null): HTMLElement | null => (field?.checkVisibility?.() === false ? null : field)
function placeOf(form: HTMLFormElement, conflict: LiveConflict): Place {
  const { name, theirs, by } = conflict
  const own = props.show?.[name] as ((value: unknown) => string) | undefined
  const value = own && theirs !== null && theirs !== undefined ? own(theirs) : readingOf(form, name, theirs, current(name), { t, locale: locale.value })
  const lead = t(value === undefined ? 'ui.formTheirsToo' : value === '' ? 'ui.formTheirsEmpty' : 'ui.formTheirs', { who: by ?? t('ui.formSomebody') })
  return { ...conflict, field: seen(fieldOf(form, name)), label: labelOf(form, name), value: value ?? '', lead }
}
function find(): void {
  const form = formElement()
  if (!form) return
  const before = new Set(places.value.map(({ name, value }) => `${name} ${value}`))
  places.value = props.form.conflicts.value.map((conflict) => placeOf(form, conflict))
  const fresh = places.value.filter(({ name, value }) => !before.has(`${name} ${value}`))
  said.value = fresh.map(({ label, lead, value }) => `${label}: ${lead} ${value}`).join(' ')
}
onMounted(() => {
  props.form.asks.value = formElement
  find()
})
watch(() => [props.form.conflicts.value, locale.value], find, { flush: 'post' })
/** While a question is open its field may go, or come back: the line goes along, or stands here. */
const watcher = new MutationObserver(() => {
  const form = formElement()
  if (form && places.value.some(({ name, field }) => seen(fieldOf(form, name)) !== field)) find()
})
watch(() => places.value.length > 0, (open) => {
  watcher.disconnect()
  if (open) watcher.observe(formElement()!, { childList: true, subtree: true, attributeFilter: ['hidden', 'style', 'class', 'open', 'data-folded'] })
})
onBeforeUnmount(() => {
  watcher.disconnect()
  if (props.form.asks.value === formElement) props.form.asks.value = undefined
})
watch(() => props.form.asks, (now, before) => {
  if (before.value === formElement) before.value = undefined
  now.value = formElement
})

async function take({ name, theirs }: Place): Promise<void> {
  typeOver(formElement(), name, theirs, current(name))
  props.form.take(name)
  await nextTick()
  focusAfter(formElement(), name)
  tint([name])
}
async function keep({ name }: Place): Promise<void> {
  props.form.keep(name)
  await nextTick()
  focusAfter(formElement(), name)
}

function tint(names: readonly string[]): void {
  const form = formElement()
  if (!form) return
  for (const name of names) {
    const field = fieldOf(form, name)
    field?.setAttribute('data-pushed', '')
    field?.addEventListener('animationend', () => field.removeAttribute('data-pushed'), { once: true })
  }
}
watch(() => props.form.pushed.value, tint, { flush: 'post' })
</script>

<template>
  <div ref="root" class="ui-live-changes">
    <p class="ui-visually-hidden" role="status">{{ said }}</p>
    <Teleport v-for="place in places" :key="place.name" :to="place.field" :disabled="!place.field">
      <div class="ui-live-changes__conflict" :data-conflict="place.name" role="group" :aria-label="place.label">
        <p class="ui-live-changes__theirs">
          <Icon name="users" size="sm" class="ui-live-changes__sign" />
          <span :id="`${id}-${place.name}`" class="ui-live-changes__text"><span class="ui-live-changes__stopped">{{ t('ui.barFailed') }}. </span><template v-if="!place.field">{{ place.label }}: </template>{{ place.lead }} <strong v-if="place.value" :data-long="place.value.length > 80 || undefined">{{ place.value }}</strong></span>
        </p>
        <div class="ui-live-changes__answers">
          <Button size="sm" :aria-describedby="`${id}-${place.name}`" @click="take(place)">{{ t('ui.formTake') }}</Button>
          <Button size="sm" :aria-describedby="`${id}-${place.name}`" @click="keep(place)">{{ t('ui.formKeep') }}</Button>
        </div>
      </div>
    </Teleport>
    <LiveBefore :form="form" :element="formElement" :show="show" />
  </div>
</template>

<style scoped>
.ui-live-changes { display: grid; gap: var(--ui-space-2); }
/* Nothing to say: no gap of the form around it either. */
.ui-live-changes:not(:has(.ui-live-changes__conflict)) { position: absolute; }
/* In a Field: its last line, over both columns. */
.ui-field > .ui-live-changes__conflict { grid-column: 1 / -1; grid-row: 6; }
.ui-live-changes__conflict {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-2) var(--ui-space-3);
  margin-block-start: var(--ui-space-2);
  padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-3);
  /* Seen where grounds are taken away (forced colours), and ringed when Save had to stop for it. */
  border: var(--ui-border-width) solid transparent;
  border-radius: var(--ui-radius-control);
  background: var(--ui-warning-soft);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  /* It comes out of the field it is about. */
  animation: ui-live-changes-in var(--ui-duration) var(--ui-ease-out) backwards;
}
.ui-live-changes__conflict[data-asked] { border-color: var(--ui-warning-ink); box-shadow: 0 0 0 var(--ui-border-width) var(--ui-warning-ink); animation: ui-live-changes-asked var(--ui-duration-slow) var(--ui-ease-out); }
.ui-live-changes__theirs { flex: 1 1 14rem; display: flex; align-items: flex-start; gap: var(--ui-space-2); min-width: 0; }
.ui-live-changes__sign { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-warning-ink); }
.ui-live-changes__text { min-width: 0; overflow-wrap: anywhere; white-space: pre-line; }
/* Said once Save had to stop for it. */
.ui-live-changes__conflict:not([data-asked]) .ui-live-changes__stopped { display: none; }
.ui-live-changes__text strong { font-weight: var(--ui-weight-semibold); }
/* A paragraph is read, not shouted, and does not push the form away. */
.ui-live-changes__text strong[data-long] { display: block; max-height: 8lh; margin-block-start: var(--ui-space-1); overflow-y: auto; font-weight: var(--ui-weight-normal); text-wrap: pretty; }
.ui-live-changes__answers { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
/* The ring closes in on it; the words on it stay readable. */
@keyframes ui-live-changes-asked { from { box-shadow: 0 0 0 var(--ui-space-1) var(--ui-warning-ink); } }
@keyframes ui-live-changes-in { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
</style>

<style>
/* A value that came in by itself: the box of its field is tinted for a moment. */
.ui-field[data-pushed] .ui-control { animation: ui-live-pushed calc(2 * var(--ui-duration-slow)) var(--ui-ease); }
@keyframes ui-live-pushed { from, 40% { background-color: var(--ui-selected); } }
</style>
