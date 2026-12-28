<script setup lang="ts" generic="Value extends string | number">
// TokenField: several values out of a list, or new ones, as tokens in one field: tags, recipients,
// the people who have to agree, in the order they were taken. The list is OptionList's, the keys in the
// text are Combobox's; this file is what comes with several: the tokens, taking one away, a pasted list.
import { computed, nextTick, onBeforeUnmount, ref, useId, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useControl } from '../Field/field'
import Icon from '../Icon/Icon.vue'
import { fold, type ListOption } from '../listbox'
import { fewOptions, useOptions, type OptionCreate, type OptionSearch, type OptionValue } from '../OptionList/options'
import OptionFace from '../OptionList/OptionFace.vue'
import OptionList from '../OptionList/OptionList.vue'
import OptionPanel from '../OptionList/OptionPanel.vue'
import { usePhone } from '../OptionList/phone'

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
const { native, box, name: called } = useControl(() => [props.modelValue.length > 0 ? `${id}-chosen` : undefined])
const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const view = ref<InstanceType<typeof OptionList> | null>(null)
const phone = usePhone()

const readonly = computed(() => native.value['readonly'] !== undefined && native.value['readonly'] !== false)
const locked = computed(() => props.disabled || readonly.value)
const listing = computed(() => props.search !== undefined || props.options !== undefined)
const sheet = computed(() => phone.value && (props.search !== undefined || (props.options?.length ?? 0) > fewOptions))
const title = computed(() => called.value || props.placeholder || t('ui.results'))

const list = useOptions(props, { several: true, values: () => props.modelValue, take })
const { open, text } = list
const tokens = computed(() => props.modelValue.map((value) => ({ ...list.find(value), partly: false })).concat((props.partly ?? []).map((value) => ({ ...list.find(value), partly: true }))))

/** What was typed and left without taking anything. It stays, and the field says so: it is not in the value. */
const left = ref('')
watchEffect(() => input.value?.setCustomValidity(left.value ? t(props.create ? 'ui.tokenLeftNew' : 'ui.tokenLeft', { text: left.value }) : ''), { flush: 'post' })

/** For assistive technology: what a press did to the tokens. */
const said = ref('')
const blinking = ref<OptionValue | null>(null)
let blink: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(blink))

function change(values: OptionValue[]): void {
  emit('update:modelValue', values as Value[])
}
function add(options: ListOption[]): void {
  const news = options.filter(({ value }, at) => !list.isChosen(value) && options.findIndex((other) => other.value === value) === at)
  if (news.length === 0) return
  if (props.partly?.some((value) => news.some((option) => option.value === value))) emit('update:partly', props.partly.filter((value) => !news.some((option) => option.value === value)))
  change([...props.modelValue, ...news.map(({ value }) => value)])
  said.value = t('ui.tokenAdded', { name: news.map(({ label }) => label).join(', ') })
}
function take(option: ListOption): void {
  const typed = Boolean(text.value?.trim())
  if (!list.isChosen(option.value)) add([option])
  // Typed again: it is there already, and it shows where.
  else if (typed) {
    clearTimeout(blink)
    blinking.value = null
    void nextTick(() => (blinking.value = option.value))
    blink = setTimeout(() => (blinking.value = null), 1000)
  } else remove(option)
  // With the next render, so that what was taken is known and stands on top.
  if (typed) void nextTick(() => open.value && list.type(''))
}
function remove({ value, label, partly }: ListOption & { partly?: boolean }): void {
  if (partly) emit('update:partly', props.partly!.filter((other) => other !== value))
  else change(props.modelValue.filter((other) => other !== value))
  said.value = t('ui.tokenRemoved', { name: label })
}

const marks = (): HTMLElement[] => [...(root.value?.querySelectorAll<HTMLElement>('.ui-token-field__remove') ?? [])]
/** Takes the token away and leaves the focus beside it: on the one that moved up, the one before, or in the text. */
async function removeAt(at: number, back = false): Promise<void> {
  const inside = root.value?.contains(document.activeElement) && document.activeElement !== input.value
  remove(tokens.value[at]!)
  if (!inside) return
  await nextTick()
  const rest = marks()
  ;(rest[back ? Math.max(0, at - 1) : at] ?? (back ? rest.at(-1) : undefined) ?? input.value)?.focus()
}

function show(): void {
  const element = input.value
  if (open.value || !element || element.matches(':disabled') || element.readOnly) return
  element.focus()
  if (left.value) list.type(left.value)
  else if (listing.value) list.show()
}
function onInput(event: Event): void {
  left.value = said.value = ''
  list.type((event.target as HTMLInputElement).value)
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
    last.focus()
  } else if (event.key === 'Tab') {
    if (ready) list.take(list.active.value)
  } else if ((event.key === ',' || event.key === ';') && ready && !list.rows.value.some(({ label }) => fold(label).includes(fold(`${element.value}${event.key}`)))) {
    event.preventDefault()
    list.take(list.active.value)
  } else list.keydown(event)
}
function onTokenKey(event: KeyboardEvent, at: number): void {
  const all = marks()
  const step = towards(event.key)
  if (step !== 0) (all[at + step] ?? (step > 0 ? input.value : null))?.focus()
  else if (event.key === 'Home') all[0]?.focus()
  else if (event.key === 'End') input.value?.focus()
  else if (event.key === 'Backspace' || event.key === 'Delete') void removeAt(at, event.key === 'Backspace')
  else {
    // A letter goes on in the text.
    if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) input.value?.focus()
    return
  }
  event.preventDefault()
}

/** One of a pasted list: an option of that name, a new one, or nothing. */
async function named(word: string): Promise<ListOption | undefined> {
  const same = (options: readonly ListOption[]): ListOption | undefined => options.find(({ label, disabled }) => !disabled && fold(label) === fold(word))
  const found = same(props.search ? (await props.search(word, new AbortController().signal)).options : props.options ?? [])
  if (found || !props.create) return found
  return props.create(word)
}
async function onPaste(event: ClipboardEvent): Promise<void> {
  const words = [...new Set((event.clipboardData?.getData('text') ?? '').split(/[,;\t\r\n]+/).map((word) => word.trim()).filter(Boolean))]
  if (words.length < 2 || locked.value) return
  event.preventDefault()
  const answers = await Promise.allSettled(words.map(named))
  const found: ListOption[] = []
  const missed: string[] = []
  answers.forEach((answer, at) => (answer.status === 'fulfilled' && answer.value ? found.push(answer.value) : missed.push(words[at]!)))
  found.forEach(list.remember)
  add(found)
  // What nobody knows stays in the text, to be put right.
  if (missed.length > 0) list.type(missed.join(', '))
}

/** The person is done here: a text that names one option takes it, any other stays and is said to be left over. */
function leave(): void {
  if (list.creating.value) return
  const typed = text.value?.trim() ?? ''
  const named = typed ? list.complete.value.filter(({ label, disabled }) => !disabled && fold(label) === fold(typed)) : []
  list.close()
  said.value = ''
  if (named.length === 1) {
    list.remember(named[0]!)
    add(named)
  } else if (typed) left.value = typed
}
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  if ((next && root.value?.contains(next)) || document.activeElement === input.value || (open.value && sheet.value)) return
  leave()
}
watch(() => props.disabled, (off) => off && list.close())

/** A press between the tokens is meant for the text. */
function press(event: MouseEvent): void {
  if (event.target !== root.value || locked.value) return
  event.preventDefault()
  show()
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div ref="root" class="ui-token-field ui-control" v-bind="box" :data-size="size" :data-open="open || undefined" :data-listing="listing || undefined" @mousedown="press" @focusout="onFocusOut">
    <TransitionGroup v-if="tokens.length > 0" tag="ul" name="ui-token" class="ui-token-field__tokens" role="list" :aria-label="t('ui.chosenOf', { name: title })">
      <li v-for="(token, at) in tokens" :key="token.value" class="ui-token-field__token" :class="{ 'ui-changed': blinking === token.value }" :data-partly="token.partly || undefined" :data-value="token.value">
        <OptionFace :option="token" />
        <button v-if="token.partly && !locked" type="button" class="ui-token-field__all" tabindex="-1" :title="t('ui.tokenAll')" :aria-label="`${token.label}, ${t('ui.tokenAll')}`" @mousedown.prevent @click="add([token])">{{ token.label }}</button>
        <span v-else class="ui-token-field__words" :title="token.label">{{ token.label }}</span>
        <button v-if="!locked" type="button" class="ui-token-field__remove" tabindex="-1" :aria-label="t('ui.removeFile', { name: token.label })" @mousedown.prevent @click="removeAt(at)" @keydown="onTokenKey($event, at)">
          <Icon name="x" size="sm" />
        </button>
      </li>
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
      :value="(sheet ? null : text) ?? left"
      :placeholder="tokens.length > 0 ? undefined : placeholder"
      :disabled="disabled"
      aria-autocomplete="list"
      :aria-haspopup="sheet ? 'dialog' : undefined"
      :aria-expanded="open"
      :aria-controls="open && !sheet ? `${list.id}-list` : undefined"
      :aria-activedescendant="open && !sheet ? list.activeId.value : undefined"
      @input="onInput"
      @click="show"
      @keydown="onKeydown"
      @paste="onPaste"
    >
    <button v-if="listing && !readonly" type="button" class="ui-token-field__chevron" tabindex="-1" aria-hidden="true" :disabled="disabled" @mousedown.prevent @click="open ? list.close() : show()"><Icon name="chevron-down" /></button>
    <OptionPanel :open="open" :anchor="() => root" :title="title" :sheet="sheet" match-width done @opened="sheet && view?.focus()" @close="(reason) => reason === 'sheet' ? list.close() : leave()" @gone="list.gone">
      <OptionList ref="view" :list="list" :label="title" several :partly="partly" :keys="sheet ? 'search' : 'outside'" :placeholder="placeholder">
        <template v-if="$slots.option" #option="scope"><slot name="option" v-bind="scope" /></template>
        <template v-if="$slots.footer" #footer><slot name="footer" /></template>
      </OptionList>
    </OptionPanel>
    <span v-if="modelValue.length > 0" :id="`${id}-chosen`" class="ui-visually-hidden">{{ t('ui.chosenOf', { name: tokens.filter(({ partly }) => !partly).map(({ label }) => label).join(', ') }) }}</span>
    <span class="ui-visually-hidden" role="status">{{ said || (open && !sheet ? view?.status : '') }}</span>
  </div>
</template>

<style scoped>
.ui-token-field {
  --_box: var(--ui-control-h);
  /* What is left of the box inside its line and a small gap. */
  --_token: calc(var(--_box) - 2 * var(--ui-space-1) - 2 * var(--ui-border-width));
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
/* The tokens and the text flow as one line. */
.ui-token-field__tokens { display: contents; list-style: none; }

.ui-token-field__token {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-1);
  min-width: 0;
  max-width: 100%;
  height: var(--_token);
  padding-inline-start: var(--ui-space-2);
  background: color-mix(in srgb, var(--ui-ink) 8%, transparent);
  border: var(--ui-border-width) solid transparent;
  border-radius: max(var(--ui-radius-sm), calc(var(--ui-radius-control) - var(--ui-space-1)));
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  cursor: default;
  --ui-icon-md: var(--ui-icon-sm);
  --ui-option-face: calc(var(--_token) - var(--ui-space-2));
}
.ui-token-field__token:has(> .ui-option-face) { padding-inline-start: var(--ui-space-1); }
.ui-token-field__token[data-partly] { background: none; border: var(--ui-border-width) dashed var(--ui-border-strong); color: var(--ui-muted); }
.ui-token-field__words, .ui-token-field__all { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-token-field__all { padding: 0; background: none; border: 0; color: inherit; font: inherit; }
.ui-token-field:is([data-invalid]) .ui-token-field__token { border-color: transparent; }
/* Without its X the words end as they begin. */
.ui-token-field__token > :last-child:not(button) { padding-inline-end: var(--ui-space-2); }
.ui-token-field:has(> input:disabled) .ui-token-field__token { color: var(--ui-muted); }

.ui-token-field__remove {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  align-self: center;
  width: 1.5rem;
  height: var(--_token);
  margin: 0;
  padding: 0;
  background: none;
  border: 0;
  border-radius: inherit;
  color: var(--ui-muted);
}
/* A full target for a finger; the sign stays where it is. */
@media (pointer: coarse) {
  .ui-token-field__remove, .ui-token-field__all { height: var(--ui-touch-min); margin-block: calc((var(--_token) - var(--ui-touch-min)) / 2); }
  .ui-token-field__remove { width: var(--ui-touch-min); margin-inline: calc(-1 * var(--ui-space-3)) calc(-1 * var(--ui-space-1)); }
  .ui-token-field__all { min-width: var(--ui-touch-min); }
}
@media (hover: hover) {
  .ui-token-field__remove:hover, .ui-token-field__all:hover { color: var(--ui-ink); }
}
/* The ring is the token's: it is what Backspace takes away. */
.ui-token-field__remove:focus-visible { outline: 0; }
.ui-token-field__token:has(> .ui-token-field__remove:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: 0; }

/* As wide as what is typed: it goes to the next line when it has to, not before. */
.ui-token-field__input { flex: 1 1 auto; width: 2rem; min-width: 2rem; field-sizing: content; align-self: auto; height: var(--_box); margin: calc((var(--_token) - var(--_box)) / 2) 0; padding: 0 var(--ui-space-1); }
@supports (field-sizing: content) { .ui-token-field__input { width: auto; } }
.ui-token-field__input:is(:disabled, [readonly]) { min-width: 0; flex-basis: 0; }
.ui-token-field__input:first-child { padding-inline-start: calc(var(--ui-control-px) - var(--ui-space-1)); }
/* On the first line, however many there are. */
.ui-token-field__chevron { position: absolute; inset-block-start: calc(-1 * var(--ui-border-width)); inset-inline-end: calc(-1 * var(--ui-border-width)); display: inline-grid; place-items: center; width: var(--_box); height: var(--_box); padding: 0; background: none; border: 0; color: var(--ui-muted); }
.ui-token-field__chevron:disabled { color: var(--ui-disabled-ink); cursor: not-allowed; }
@media (hover: hover) { .ui-token-field__chevron:hover:not(:disabled) { color: var(--ui-ink); } }
.ui-token-field__chevron > svg { transition: rotate var(--ui-duration-fast) var(--ui-ease); }
.ui-token-field[data-open] .ui-token-field__chevron > svg { rotate: calc(var(--ui-moves) * 180deg); }

/* A new one grows where it stands, the others close up behind one that went. */
.ui-token-enter-active { transition: opacity var(--ui-duration) var(--ui-ease-out), scale var(--ui-duration) var(--ui-ease-out); }
.ui-token-enter-from { opacity: 0; scale: calc(1 - var(--ui-motion) * 0.1); }
.ui-token-leave-active { display: none; }
.ui-token-move { transition: transform var(--ui-duration-move) var(--ui-ease); }
</style>
