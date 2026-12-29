<script setup lang="ts" generic="Value extends string | number">
// TokenField: several values out of a list, or new ones, as tokens in one field: tags, recipients,
// the people who have to agree, in the order they were taken. The list is OptionList's, the keys in the
// text are Combobox's; this file is what comes with several: the tokens, taking one away, a pasted list.
// What the server still has to make or look up is a token already (OptionList's coming.ts).
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useControl } from '../Field/field'
import Icon from '../Icon/Icon.vue'
import { fold, foldName, matchOptions, type ListOption } from '../listbox'
import { unmade, useComing } from '../OptionList/coming'
import { fromFooter, typeInto, useLeftText, useOtherValue } from '../OptionList/left'
import { fewOptions, firstOption, namedOption, useOptions, type OptionCreate, type OptionResult, type OptionSearch, type OptionSource, type OptionValue } from '../OptionList/options'
import OptionList from '../OptionList/OptionList.vue'
import OptionPanel from '../OptionList/OptionPanel.vue'
import { useSheet } from '../OptionList/phone'
import FieldToken from './FieldToken.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue: readonly Value[]
  /** The whole list; filtered here. Or `search`. */
  options?: readonly ListOption[] | undefined
  /** Asks the server; wins over `options`. */
  search?: OptionSearch | undefined
  /** The options of chosen values that `options` does not hold: with `search`, always pass them. */
  selected?: readonly ListOption[] | undefined
  /** Makes an option of what was typed and is not in the list, and answers it. Alone, without a list, for free words. */
  create?: OptionCreate | undefined
  /** For several records at once: the values that only some of them have. */
  partly?: readonly Value[] | undefined
  placeholder?: string | undefined
  name?: string | undefined
  disabled?: boolean | undefined
  size?: 'sm' | 'md' | undefined
}>(), { size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [values: Value[]]; 'update:partly': [values: Value[]] }>()
defineSlots<{ option?: (scope: { option: ListOption; active: boolean; chosen: boolean }) => unknown; footer?: () => unknown }>()

const { t } = useI18n()
const id = useId()
const { native, box, name: called } = useControl(() => [props.modelValue.length + (props.partly?.length ?? 0) > 0 ? `${id}-chosen` : undefined])
const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const view = ref<InstanceType<typeof OptionList> | null>(null)

const readonly = computed(() => native.value['readonly'] !== undefined && native.value['readonly'] !== false)
const locked = computed(() => props.disabled || readonly.value)
const listing = computed(() => props.search !== undefined || props.options !== undefined)
const title = computed(() => called.value || props.placeholder || t('ui.results'))

// The chosen ones stand right above the list; a sheet covers them.
const source: OptionSource = {
  get options() { return props.options },
  get search() { return props.search },
  get selected() { return props.selected },
  get create() { return props.create && createAll },
}
/** A comma ends a word: "Stool, Lamp" that came back refused is two again. */
function createAll(text: string): ListOption | Promise<ListOption> {
  const words = wordsIn(text)
  if (words.length < 2) return make(text, props.create!)
  void bring(words, named)
  return { value: unmade, label: text }
}
const list = useOptions(source, { several: true, chosenFirst: () => sheet.value, coming: () => (sheet.value ? coming.value.map(({ label }) => label) : []), values: () => props.modelValue, take, ahead: (word, mark) => void bring([word], (each, signal) => first(each, signal, mark)) })
const { open, text, left, waiting } = list
const sheet = useSheet(open, () => props.search !== undefined || (props.options?.length ?? 0) > fewOptions)
const { coming, bring, make, forget } = useComing((found) => {
  list.arrived(found)
  add(found)
}, back)
const { onItsWay, hush } = useLeftText(input, list, () => shown.value, () => coming.value[0]?.label, forget)
const { mine, latest } = useOtherValue(() => props.modelValue, () => {
  if (waiting.value || left.value) list.close()
  else list.hold()
  forget()
})
/** What is typed; while a sheet lies over it, that is there. */
const shown = computed(() => (sheet.value ? null : text.value) ?? left.value?.text ?? '')
const listed = computed(() => open.value && !sheet.value && (list.rows.value.length > 0 || list.offered.value !== null))
/** Where only free words are taken there is no list: the panel is there for a word that is typed, and for why one was refused. */
const panel = computed(() => open.value && (listing.value || shown.value.trim() !== '' || list.refused.value !== undefined || list.missed.value !== null))
const tokens = computed(() => {
  const all = [...props.modelValue.map((value) => ({ ...list.find(value), partly: false })), ...(props.partly ?? []).filter((value) => !list.isChosen(value)).map((value) => ({ ...list.find(value), partly: true }))]
  // Two of one name: here, too, it says which is which.
  return all.map((token) => (token.hint && all.some(({ value, label }) => value !== token.value && foldName(label) === foldName(token.label)) ? { ...token, label: `${token.label}, ${token.hint}` } : token))
})

/** For assistive technology: what the tokens show. */
const summary = computed(() => {
  const words = (partly: boolean): string => tokens.value.filter((token) => token.partly === partly).map(({ label }) => label).join(', ')
  return [words(false) && t('ui.chosenOf', { name: words(false) }), words(true) && t('ui.partlyOf', { name: words(true) })].filter(Boolean).join('. ')
})
/** For assistive technology: what a press did to the tokens. */
const said = ref('')
const blinking = ref<OptionValue | null>(null)
let blink: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(blink))

function change(values: OptionValue[]): void {
  mine(values)
  emit('update:modelValue', values as Value[])
}
function add(options: ListOption[]): void {
  const now = latest()
  const news = options.filter(({ value }, at) => !now.includes(value) && options.findIndex((other) => other.value === value) === at)
  // Typed again: it is there already, and it shows where.
  if (news.length === 0) return options[0] && point(options[0].value)
  if (props.partly?.some((value) => news.some((option) => option.value === value))) emit('update:partly', props.partly.filter((value) => !news.some((option) => option.value === value)))
  change([...now, ...news.map(({ value }) => value)])
  said.value = t('ui.tokenAdded', { name: news.map(({ label }) => label).join(', ') })
}
/** Nobody knows them, or they could not be made: back into the text, before what is typed there now. */
function back(words: string[], why: unknown): void {
  const rest = [...words, (text.value ?? left.value?.text ?? '').trim()].filter(Boolean).join(', ')
  if (open.value || document.activeElement === input.value) {
    list.type(rest)
    list.refused.value = why
  } else left.value = { text: rest, why }
}
function point(value: OptionValue): void {
  clearTimeout(blink)
  blinking.value = null
  void nextTick(() => (blinking.value = value))
  blink = setTimeout(() => (blinking.value = null), 1000)
}
function take(option: ListOption, pressed: boolean): void {
  const typed = Boolean(text.value?.trim())
  if (option.value === unmade) said.value = ''
  // Of one that is there a press on its row with the tick takes it away, and so does Enter where nothing is typed.
  else if (list.isChosen(option.value) && (pressed || !typed)) remove(option)
  // Behind one that is still being made: they stand in the order they were taken.
  else if (coming.value.length > 0) void (coming.value.some(({ label }) => foldName(label) === foldName(option.label)) || bring([option.label], () => Promise.resolve(option)))
  else add([option])
  if (!open.value) list.close()
  // With the next render, so that what was taken is known.
  else if (typed) void nextTick(() => open.value && list.type(''))
}
function remove({ value, label, partly }: ListOption & { partly?: boolean }): void {
  if (partly) emit('update:partly', props.partly!.filter((other) => other !== value))
  else change(latest().filter((other) => other !== value))
  said.value = t('ui.tokenRemoved', { name: label })
}

const marks = (): HTMLElement[] => [...(root.value?.querySelectorAll<HTMLElement>('.ui-field-token__remove') ?? [])]
/** Where the arrow keys stop: with a dashed one also on its words, which give it to all. */
const stops = (): HTMLElement[] => [...(root.value?.querySelectorAll<HTMLElement>('.ui-field-token__all, .ui-field-token__remove') ?? [])]
/** Takes the token away and leaves the focus beside it: on the one that moved up, the one before, or in the text. */
async function removeAt(at: number, back = false): Promise<void> {
  const inside = root.value?.contains(document.activeElement) && document.activeElement !== input.value
  remove(tokens.value[at]!)
  if (!inside) return
  await nextTick()
  const rest = marks()
  ;(rest[back ? Math.max(0, at - 1) : at] ?? (back ? rest.at(-1) : undefined) ?? input.value)?.focus()
}
/** Its words are no button any more. */
async function giveToAll(token: ListOption): Promise<void> {
  const inside = document.activeElement !== input.value && root.value?.contains(document.activeElement)
  add([token])
  await nextTick()
  if (inside) marks()[props.modelValue.indexOf(token.value as Value)]?.focus()
}

function show(): void {
  const element = input.value
  if (open.value || !element || element.matches(':disabled') || element.readOnly) return
  element.focus()
  if (left.value || waiting.value || listing.value) list.show()
}
function onInput(event: Event): void {
  said.value = ''
  typeInto(list, event)
}

const rtl = (): boolean => root.value !== null && getComputedStyle(root.value).direction === 'rtl'
const towards = (key: string): number => (key === 'ArrowLeft' ? (rtl() ? 1 : -1) : key === 'ArrowRight' ? (rtl() ? -1 : 1) : 0)

function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229 || locked.value) return
  const element = input.value!
  const ready = open.value && list.state.value === 'ready' && list.active.value >= 0 && Boolean(text.value?.trim())
  const atStart = element.selectionStart === 0 && element.selectionEnd === 0
  // The mark first, the next Backspace takes it away: one press too many deletes nothing.
  if (atStart && !event.shiftKey && (towards(event.key) === -1 || (event.key === 'Backspace' && element.value === ''))) {
    const last = marks().at(-1)
    if (!last) return
    event.preventDefault()
    // Enter is for the token now, not for a row.
    list.activate(-1)
    last.focus()
  } else if (event.key === 'Tab') {
    if (ready) list.take(list.active.value)
    else if (list.state.value === 'loading') list.leave('first')
  } else list.keydown(event)
}
function onTokenKey(event: KeyboardEvent, at: number): void {
  const all = stops()
  const step = towards(event.key)
  if (step !== 0) (all[all.indexOf(event.currentTarget as HTMLElement) + step] ?? (step > 0 ? input.value : null))?.focus()
  else if (event.key === 'Home') all[0]?.focus()
  else if (event.key === 'End') input.value?.focus()
  else if (event.key === 'Backspace' || event.key === 'Delete') void removeAt(at, event.key === 'Backspace')
  else if (event.key === 'Escape' && open.value) {
    event.stopPropagation()
    list.close()
    input.value?.focus()
  } else {
    // A letter goes on in the text.
    if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) input.value?.focus()
    return
  }
  event.preventDefault()
}

const rowsFor = async (word: string, signal: AbortSignal): Promise<OptionResult> => (props.search ? props.search(word, signal) : { options: matchOptions(props.options ?? [], word) })
/** What nobody is called is made; where a name does not say who is meant, or is of one that cannot be taken, that is for the person. */
const orMade = async (option: ListOption | null | undefined, word: string): Promise<ListOption | undefined> => (option === undefined ? props.create?.(word) : option ?? undefined)
/** One word of a pasted list: an option of that name, a new one, or nothing. */
const named = async (word: string, signal: AbortSignal): Promise<ListOption | undefined> => orMade(namedOption(await rowsFor(word, signal), word), word)
/** A word that a key took before its rows were there: what the key would have taken then. */
async function first(word: string, signal: AbortSignal, mark = ''): Promise<ListOption | undefined> {
  const answer = await rowsFor(word, signal)
  // The comma was a letter of a name.
  if (mark && answer.options.some(({ label }) => fold(label).includes(fold(word + mark)))) return undefined
  return orMade(firstOption(answer, word), word)
}
const wordsIn = (text: string): string[] => [...new Set(text.split(/[,;\t\r\n]+/).map((word) => word.trim()).filter(Boolean))]
function onPaste(event: ClipboardEvent): void {
  const words = wordsIn(event.clipboardData?.getData('text') ?? '')
  if (words.length < 2 || locked.value) return
  event.preventDefault()
  void bring(words, named)
}

function leave(): void {
  said.value = ''
  list.leave()
}
/** The sheet of a phone has the field with the text: a list is pasted there, and Tab takes what is typed. */
function inSheet(event: KeyboardEvent): void {
  if (!sheet.value || event.shiftKey || event.isComposing || !text.value?.trim() || (list.state.value === 'ready' && list.active.value < 0)) return
  event.preventDefault()
  if (list.state.value === 'loading') list.leave('first')
  else if (list.active.value >= 0) list.take(list.active.value)
}
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  if ((next && root.value?.contains(next)) || document.activeElement === input.value || (open.value && sheet.value)) return
  leave()
  hush(event)
}
watch(locked, (now) => now && list.close())

/** A press between the tokens is meant for the text. */
function press(event: MouseEvent): void {
  if (event.target !== root.value || locked.value) return
  event.preventDefault()
  show()
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div ref="root" class="ui-token-field ui-control" v-bind="box" :data-size="size" :data-open="open || undefined" :data-listing="listing || undefined" :data-waiting="onItsWay !== undefined || undefined" @mousedown="press" @change="hush" @focusout="onFocusOut" @keydown.esc="fromFooter(list, input, $event)">
    <TransitionGroup v-if="tokens.length + coming.length > 0" tag="ul" name="ui-token" class="ui-token-field__tokens" role="list" :aria-label="t('ui.chosenOf', { name: title })" @before-leave="(row) => row.setAttribute('inert', '')">
      <FieldToken v-for="(token, at) in tokens" :key="token.value" :option="token" :partly="token.partly" :locked="locked" :again="blinking === token.value" @remove="removeAt(at)" @all="giveToAll(token)" @move="(event) => onTokenKey(event, at)" />
      <FieldToken v-for="{ key, label } in coming" :key="key" :option="{ value: key, label }" coming />
    </TransitionGroup>
    <input
      ref="input"
      autocomplete="off"
      spellcheck="false"
      v-bind="native"
      class="ui-control__native ui-token-field__input"
      type="text"
      role="combobox"
      :inputmode="sheet ? 'none' : undefined"
      :name="name"
      :required="(Boolean(native['required']) && modelValue.length === 0) || undefined"
      :value="shown"
      :placeholder="tokens.length + coming.length > 0 ? undefined : placeholder"
      :disabled="disabled"
      aria-autocomplete="list"
      :aria-haspopup="sheet ? 'dialog' : undefined"
      :aria-expanded="sheet ? open : listed"
      :aria-controls="listed ? `${list.id}-list` : undefined"
      :aria-activedescendant="listed ? list.activeId.value : undefined"
      @input="onInput"
      @click="show"
      @keydown="onKeydown"
      @paste="onPaste"
    >
    <button v-if="listing && !readonly" type="button" class="ui-token-field__chevron" tabindex="-1" aria-hidden="true" :disabled="disabled" @mousedown.prevent @click="open ? list.close() : show()">
      <Icon name="chevron-down" />
      <span v-if="waiting" class="ui-token-field__wait"><Icon name="loader-circle" busy /></span>
    </button>
    <OptionPanel :open="panel" :anchor="() => root" :title="title" :sheet="sheet" match-width done @opened="sheet && view?.focus()" @close="(reason) => reason === 'sheet' ? list.close() : leave()" @gone="list.gone">
      <OptionList ref="view" :list="list" :label="title" several :partly="partly" :keys="sheet ? 'search' : 'outside'" :placeholder="placeholder" @paste="onPaste" @keydown.tab="inSheet">
        <template v-if="$slots.option" #option="scope"><slot name="option" v-bind="scope" /></template>
        <template v-if="$slots.footer" #footer><slot name="footer" /></template>
      </OptionList>
    </OptionPanel>
    <span v-if="tokens.length > 0" :id="`${id}-chosen`" class="ui-visually-hidden">{{ summary }}</span>
    <span class="ui-visually-hidden" role="status">{{ said || (panel && !sheet ? view?.status : '') }}</span>
  </div>
</template>

<style scoped>
.ui-token-field {
  --_box: var(--ui-control-h);
  /* What is left of the box inside its line and a small gap. */
  --_token: calc(var(--_box) - 2 * var(--ui-space-1) - 2 * var(--ui-border-width));
  /* What the text needs while nothing is typed. */
  --_caret: calc(var(--ui-space-1) + 2px);
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-1);
  padding: var(--ui-space-1);
  cursor: text;
}
.ui-token-field[data-size="sm"] { --_box: var(--ui-control-h-sm); --ui-icon-md: var(--ui-icon-sm); }
.ui-token-field[data-listing] { padding-inline-end: var(--_box); }
/* On its way is not wrong, nor is half a word. */
.ui-token-field:is([data-waiting], [data-open]):not([data-invalid]):has(> :user-invalid) { --_line: var(--ui-border-strong); }
/* Words to read, on the edge of the other fields. */
.ui-token-field:has(> input:is(:disabled, [readonly])) { column-gap: var(--ui-space-2); padding-inline-start: calc(var(--ui-control-px) - var(--ui-border-width)); }
/* The tokens and the text flow as one line. */
.ui-token-field__tokens { display: contents; list-style: none; }

.ui-token-field:has(> input:disabled) :deep(.ui-field-token) { color: var(--ui-muted); }

/* As wide as what is typed: it goes to the next line when it has to, not before. Without field-sizing it needs room for a word. */
.ui-token-field__input { flex: 1 1 auto; width: 4rem; min-width: var(--_caret); field-sizing: content; align-self: auto; height: var(--_box); margin: calc((var(--_token) - var(--_box)) / 2) 0; padding: 0; padding-inline-start: var(--ui-space-1); }
@supports (field-sizing: content) { .ui-token-field__input { width: auto; } }
/* Nothing is typed behind words that are only read: it has the focus and no line of its own. */
.ui-token-field__tokens ~ .ui-token-field__input:is(:disabled, [readonly]) { position: absolute; width: 1px; min-width: 0; padding: 0; }
.ui-token-field__input:first-child { padding-inline-start: calc(var(--ui-control-px) - var(--ui-space-1)); }
/* On the first line, however many there are. */
.ui-token-field__chevron { position: absolute; inset-block-start: calc(-1 * var(--ui-border-width)); inset-inline-end: calc(-1 * var(--ui-border-width)); display: inline-grid; place-items: center; width: var(--_box); height: var(--_box); padding: 0; background: none; border: 0; color: var(--ui-muted); }
.ui-token-field__chevron:disabled { color: var(--ui-disabled-ink); cursor: not-allowed; }
@media (hover: hover) { .ui-token-field__chevron:hover:not(:disabled) { color: var(--ui-ink); } }
.ui-token-field__chevron > svg { transition: rotate var(--ui-duration-fast) var(--ui-ease), opacity var(--ui-duration-fast) var(--ui-ease); }
/* A fast answer shows no spinner. */
.ui-token-field__chevron > * { grid-area: 1 / 1; }
.ui-token-field__chevron:has(> .ui-token-field__wait) > svg { opacity: 0; transition-delay: var(--ui-loading-delay); }
.ui-token-field__wait { display: inline-flex; animation: ui-token-field-wait 0s var(--ui-loading-delay) backwards; }
@keyframes ui-token-field-wait { from { visibility: hidden; } }
.ui-token-field[data-open] .ui-token-field__chevron > svg { rotate: calc(var(--ui-moves) * 180deg); }

/* A new one grows where it stands, the others close up behind one that went. */
.ui-token-enter-active { transition: opacity var(--ui-duration) var(--ui-ease-out), scale var(--ui-duration) var(--ui-ease-out); }
.ui-token-enter-from { opacity: 0; scale: calc(1 - var(--ui-motion) * 0.1); }
.ui-token-leave-active { display: none; }
/* One that comes up from the next line covers the one it passes: two names on each other cannot be read. */
.ui-token-move { --_under: var(--ui-field-ground); transition: transform var(--ui-duration-move) var(--ui-ease); }
/* Without a list the panel is about the word that is typed. That is a token now, so it has nothing left to say while it goes. */
.ui-token-field:not([data-listing]) > .ui-option-panel:not(:popover-open) { transition: none; }
</style>
