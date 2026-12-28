<script setup lang="ts" generic="Item, Patch extends object">
// LiveChanges: what somebody else changed while this form is open, at the field it is about. Put it
// anywhere in the <form>. A field nobody touched takes the new value and is tinted for a moment; a
// field that both changed shows the other value under the person's own, with a Button for each.
import { nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { formatDate, formatNumber } from '../../format'
import { controlOf, fieldOf, labelOf } from './controls'
import type { LiveConflict, LiveFormState } from './liveForm'

const props = defineProps<{
  form: LiveFormState<Item, Patch>
  /** How a value reads for a person, by field name, where it is not the text itself: a code, cents, an id. */
  show?: Readonly<Record<string, (value: never) => string>> | undefined
}>()

const { t, locale } = useI18n()
const root = useTemplateRef<HTMLElement>('root')
const formElement = (): HTMLFormElement | null => root.value?.closest('form') ?? null

interface Place extends LiveConflict { field: HTMLElement | null; label: string; value: string }
const places = shallowRef<Place[]>([])
/** Read out when a conflict comes, not while it stands there. */
const said = ref('')

function reading(name: string, value: unknown): string {
  if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) return ''
  const own = props.show?.[name] as ((value: unknown) => string) | undefined
  if (own) return own(value)
  const control = formElement() && controlOf(formElement()!, name)
  if (control instanceof HTMLSelectElement) {
    const option = [...control.options].find((each) => each.value === String(value))
    if (option) return option.text.trim()
  }
  if (typeof value === 'boolean') return t(value ? 'ui.yes' : 'ui.no')
  if (typeof value === 'number') return formatNumber(value, locale.value)
  if (Array.isArray(value)) return new Intl.ListFormat(locale.value).format(value.map(String))
  const text = String(value)
  return /^\d{4}-\d\d-\d\d$/.test(text) ? formatDate(text, locale.value) : text
}
const lead = ({ by, value }: Place): string => t(value ? 'ui.formTheirs' : 'ui.formTheirsEmpty', { who: by ?? t('ui.formSomebody') })

function find(): void {
  const form = formElement()
  if (!form) return
  const before = new Set(places.value.map(({ name, value }) => `${name} ${value}`))
  places.value = props.form.conflicts.value.map((conflict) => ({ ...conflict, field: fieldOf(form, conflict.name), label: labelOf(form, conflict.name), value: reading(conflict.name, conflict.theirs) }))
  const fresh = places.value.filter(({ name, value }) => !before.has(`${name} ${value}`))
  said.value = fresh.map((place) => `${place.label}: ${lead(place)} ${place.value}`).join(' ')
}
onMounted(find)
watch(() => [props.form.conflicts.value, locale.value], find, { flush: 'post' })

/** The Buttons go with the conflict: the focus goes to the field; on a touch screen, where that brings the keyboard, to Save. */
async function settled(name: string, settle: (name: string) => void): Promise<void> {
  settle(name)
  await nextTick()
  const form = formElement()
  const control = form && controlOf(form, name)
  const types = control?.matches('textarea, input:not([type="checkbox"], [type="radio"], [type="range"])') && matchMedia('(pointer: coarse)').matches
  const next = types ? form?.querySelector<HTMLElement>('[type="submit"]') : control
  next?.focus({ preventScroll: true })
}
function take(name: string): void {
  void settled(name, props.form.take)
  tint([name])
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
          <span class="ui-live-changes__text"><template v-if="!place.field">{{ place.label }}: </template>{{ lead(place) }} <strong v-if="place.value">{{ place.value }}</strong></span>
        </p>
        <div class="ui-live-changes__answers">
          <Button size="sm" @click="take(place.name)">{{ t('ui.formTake') }}</Button>
          <Button size="sm" @click="settled(place.name, form.keep)">{{ t('ui.formKeep') }}</Button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.ui-live-changes { display: grid; gap: var(--ui-space-2); }
/* Nothing to say: no gap of the form around it either. */
.ui-live-changes:not(:has(.ui-live-changes__conflict)) { position: absolute; }
/* In a Field: its last line, over both columns. */
.ui-live-changes__conflict {
  grid-column: 1 / -1;
  grid-row: 6;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-2) var(--ui-space-3);
  margin-block-start: var(--ui-space-2);
  padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-3);
  border-radius: var(--ui-radius-control);
  background: var(--ui-warning-soft);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  /* It comes out of the field it is about. */
  animation: ui-live-changes-in var(--ui-duration) var(--ui-ease-out) backwards;
}
.ui-live-changes__theirs { flex: 1 1 14rem; display: flex; align-items: flex-start; gap: var(--ui-space-2); min-width: 0; }
.ui-live-changes__sign { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-warning-ink); }
.ui-live-changes__text { min-width: 0; overflow-wrap: anywhere; white-space: pre-line; }
.ui-live-changes__text strong { font-weight: var(--ui-weight-semibold); }
.ui-live-changes__answers { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
@keyframes ui-live-changes-in { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
</style>

<style>
/* A value that came in by itself: the box of its field is tinted for a moment. */
.ui-field[data-pushed] .ui-control { animation: ui-live-pushed calc(2 * var(--ui-duration-slow)) var(--ui-ease); }
@keyframes ui-live-pushed { from, 40% { background-color: var(--ui-selected); } }
</style>
