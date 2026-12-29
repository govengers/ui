<script setup lang="ts">
// CommandPalette: the dialog behind Cmd or Ctrl and K. Empty, it offers what was opened last and the
// commands; a typed text finds records (search.ts) and commands (palette.ts), in the order of rows.ts.
// It stands there in its first frame and never moves: it is opened many times a day. One handler on the
// dialog runs the keyboard, opening and closing is ui/modal.ts.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLiveConnection, useLiveStatus } from '@/api/vue'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Icon from '../../Icon/Icon.vue'
import Kbd from '../../Kbd/Kbd.vue'
import { boundActions } from '../../agent/registry'
import { controlsIn } from '../../focus'
import { moveActive } from '../../listbox'
import { useModal } from '../../modal'
import { useShortcuts, type Chord } from '../../shortcuts'
import PaletteOption from './PaletteOption.vue'
import { closeness, pageCommands, placesOf, type PaletteCommand, type PaletteGroup, type PaletteNav, type RecentPick } from './palette'
import { useRecent } from './recent'
import { askOf, isAhead, isSafe, listOf, rowOf, type PaletteRow, type PaletteSection } from './rows'
import { usePaletteSearch } from './search'

const props = withDefaults(defineProps<{
  /** The kinds of records it searches, in their order. */
  groups?: readonly PaletteGroup[] | undefined
  /** Things to do, and places that are in no navigation; what the open page bound with `useAgentAction` comes by itself, in the words of its button there. */
  commands?: readonly PaletteCommand[] | undefined
  /** The areas of the application, the same list as AppShell's: they stand first, under "Go to". */
  nav?: readonly PaletteNav[] | undefined
  /** What to do with a text nothing matches: "Create customer ...". */
  otherwise?: ((text: string) => readonly PaletteCommand[]) | undefined
  /** The keys that open and close it; empty for none. */
  hotkey?: Chord | '' | undefined
  /** The localStorage key prefix of the recent picks, the pair's identity is appended; empty keeps none. */
  storageKey?: string | undefined
  /** What can be found here, in the field: "Search customers and orders". */
  placeholder?: string | undefined
  /** What the field holds when it opens: a search that something on the page already began. */
  initialText?: string | undefined
  /** Open in the page flow, no modal: docs and previews only. */
  inline?: boolean | undefined
}>(), { groups: () => [], commands: () => [], nav: () => [], hotkey: 'mod+k', storageKey: 'ui.palette.recent' })

const emit = defineEmits<{ select: [pick: RecentPick] }>()
defineSlots<{
  /** Beside the list, from 48rem: what the marked row is. `pick` is a record, `command` something to do; both are undefined while nothing is marked. */
  preview?: (scope: { pick: RecentPick | undefined; command: PaletteCommand | undefined }) => unknown
  /** In place of the icon: the face of a person. */
  mark?: (scope: { pick: RecentPick }) => unknown
}>()
const open = defineModel<boolean>('open', { default: false })

const { t } = useI18n()
const router = useRouter()
const uid = useId()
const dialog = ref<HTMLDialogElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const list = ref<HTMLElement | null>(null)
const preview = ref<HTMLElement | null>(null)
const { bind, close } = useModal(dialog, open, { inline: () => props.inline })
useShortcuts(() => t('ui.shortcutsEverywhere'), () => (props.hotkey ? [{ keys: props.hotkey, label: t('ui.paletteOpen'), run: () => (open.value = !open.value), inFields: true }] : []))

const text = ref('')
/** Enter came before the answer: it opens what the answer brings. */
let pressed = false
const typed = computed(() => text.value.trim())
/** The way down to the choices that are shown; empty on top. */
const path = shallowRef<readonly PaletteCommand[]>([])
const level = computed(() => path.value.at(-1))
/** What stood in the field on every level above. */
let above: string[] = []
const connection = useLiveConnection()
const { recent, remember } = useRecent(() => props.storageKey ?? '')
const search = usePaletteSearch(() => typed.value, () => (level.value ? [] : props.groups), connection)
const { answered, waiting, slow } = search
// The end of the connection or a new pair (logout, account switch): nothing typed or found for the old identity stays.
const status = useLiveStatus()
watch([connection, () => status.value === 'ended'], begin, { flush: 'sync' })
// Closed, it answers nothing any more: neither a search nor the Enter that waited for it leads anywhere.
watch(open, (now) => {
  if (now || props.inline) return
  pressed = false
  search.reset()
}, { flush: 'sync' })

// What the page can do is read off its buttons whenever it opens.
const commands = computed(() => [...placesOf(props.nav, t('ui.paletteGoTo')), ...props.commands, ...(open.value || props.inline ? pageCommands(boundActions(), props.commands) : [])])
const offer = computed(() => listOf({
  typed: typed.value, answered: answered.value, groups: props.groups, found: search.found.value, recent: recent.value, commands: commands.value, level: level.value,
  words: { recent: t('ui.recent'), commands: t('ui.paletteCommands'), all: (n) => t('ui.paletteAll', { n }), part: (n, total) => t('ui.positionOf', { n, total }) },
}))
const settled = computed(() => !waiting.value && search.open.value.length === 0 && search.failed.value.length === 0)
const nothing = computed(() => answered.value !== '' && offer.value.sections.length === 0 && settled.value)
/** What the page can do with a text that finds nothing. */
const instead = computed(() => (nothing.value && !level.value ? (props.otherwise?.(answered.value) ?? []).map(rowOf) : []))
const sections = computed<PaletteSection[]>(() => (instead.value.length > 0 ? [{ key: 'otherwise', rows: instead.value }] : offer.value.sections))
const rows = computed(() => sections.value.flatMap((section) => section.rows))
const icons = computed(() => rows.value.some(({ icon }) => icon !== undefined))
/** Nothing to offer before a word is typed: then it is its field alone. It opens with the first letter and stays open. */
const began = ref(false)
watch(typed, (now) => { if (now !== '') began.value = true }, { flush: 'sync' })
const bare = computed(() => !began.value && rows.value.length === 0)
const named = (keys: readonly string[]): string => props.groups.filter(({ key }) => keys.includes(key)).map(({ label }) => label).join(', ')
const late = computed(() => named(slow.value ? props.groups.map(({ key }) => key) : search.open.value))
const failed = computed(() => named(search.failed.value))
/** Said outside the listbox, which may own options and groups only. */
const spoken = computed(() => {
  // What the second Enter would do, and to what: the row itself was read before.
  if (asking.value !== undefined && marked.value) return `${marked.value.label}. ${t(askOf(marked.value))}`
  if (slow.value) return t('ui.paletteLate', { what: late.value })
  if (waiting.value || answered.value === '') return ''
  // All of it in one sentence after the other: what is there, who is still searching, and who could not.
  // The way to all of them is no result.
  const results = rows.value.length - offer.value.sections.filter(({ key, rows: own }) => own.at(-1)?.id === `${key}/all`).length
  return [
    nothing.value ? t('ui.emptyQuery', { query: answered.value }) : results > 0 && t('ui.resultCount', { n: results }, results),
    late.value && t('ui.paletteLate', { what: late.value }),
    failed.value && t('ui.paletteFailed', { what: failed.value }),
  ].filter(Boolean).join('. ')
})

// ---- the marked row ----
// Kept by its id. What the person marked stays while it is there, and when it goes nothing is marked: the next Enter may already
// be on its way. Without a choice it is the first one Enter may open, or ask about.
const chosen = ref<string>()
const active = computed(() => {
  if (chosen.value !== undefined) return rows.value.findIndex(({ id }) => id === chosen.value)
  const first = instead.value.find(isSafe) ?? instead.value[0] ?? offer.value.first
  // What changes data is meant only where nothing else can come any more.
  return first && (isSafe(first) || settled.value) ? rows.value.indexOf(first) : -1
})
const marked = computed(() => rows.value[active.value])
/** The row that asked for a second Enter. */
const asking = ref<string>()
/** So long a press is still the rest of the one that asked: the second tap of two, a bouncing key. In ms. */
const settles = 500
let justAsked: ReturnType<typeof setTimeout> | undefined
/** Nobody has answered by then: whoever comes back to the screen is asked anew. In ms. */
const patience = 10_000
let forgotten: ReturnType<typeof setTimeout> | undefined
watch(text, () => { chosen.value = asking.value = undefined; pressed = false }, { flush: 'sync' })
// Another one is marked, or the same command is about something else now: that was not what the question was about.
watch(marked, (row, was) => { if (row?.id !== asking.value || (row?.id === was?.id && row?.label !== was?.label)) asking.value = undefined })
// The first answers may be empty: then it waits for the slow ones. A row chosen by hand is opened when it is still there, and no other.
watch([waiting, rows, search.open], () => {
  if (waiting.value || !pressed) return
  const row = marked.value
  const found = row !== undefined && (chosen.value === undefined || (chosen.value === row.id && isSafe(row)))
  if (found || search.open.value.length === 0) pressed = false
  if (found) run(row)
})
// Another list begins at its top, with the row in sight that Enter opens: chosen by hand, or named in full further down.
// Only for the one who types in it: the page around a palette that stands in it does not move by itself.
watch([answered, level], () => {
  if (list.value) list.value.scrollTop = 0
  if (active.value >= 0 && document.activeElement === input.value) reveal(active.value)
}, { flush: 'post' })
const verb = computed(() => t(asking.value !== undefined ? 'ui.confirm' : marked.value?.command?.run ? 'ui.paletteRun' : 'ui.paletteGo'))

function run(row: PaletteRow): void {
  const { pick, command, to } = row
  if (command?.items) return down(command)
  // Marked by nobody, and its name typed in part: "sen" for Sensburg finds "Send reminders", and Enter meant the other.
  const asks = command?.danger || (command?.mutating && chosen.value === undefined && closeness(row.label, typed.value) < 5)
  if (asks && asking.value !== row.id) {
    asking.value = row.id
    clearTimeout(justAsked)
    justAsked = setTimeout(() => { justAsked = undefined }, settles)
    clearTimeout(forgotten)
    forgotten = setTimeout(() => { asking.value = undefined }, patience)
    return
  }
  if (asks && justAsked !== undefined) return
  asking.value = undefined
  if (pick) remember(pick)
  open.value = false
  if (pick) return emit('select', pick)
  // The palette is gone and the focus back before a command opens something of its own.
  void nextTick(() => (to ?? command?.to ? router.push((to ?? command?.to)!) : command?.run?.()))
}

/** The address of a row that leads somewhere; one that was kept from before may name a page that is gone. */
function hrefOf({ to, pick, command }: PaletteRow): string | undefined {
  const goal = to ?? pick?.to ?? command?.to
  try {
    return goal === undefined ? undefined : router?.resolve(goal).href
  } catch {
    return undefined
  }
}
/** With Ctrl, Cmd or Shift a link is the browser's: another tab, and the list stays for the next one. */
function onPress(event: MouseEvent, row: PaletteRow): void {
  if ((event.ctrlKey || event.metaKey || event.shiftKey) && hrefOf(row) !== undefined) return
  event.preventDefault()
  chosen.value = row.id
  run(row)
}

function down(command: PaletteCommand): void {
  path.value = [...path.value, command]
  above.push(text.value)
  text.value = ''
  search.reset()
  const now = command.items?.find(({ checked }) => checked)
  chosen.value = now && `command:${now.id}`
  input.value?.focus()
}
function up(): void {
  const from = level.value
  path.value = path.value.slice(0, -1)
  search.reset()
  text.value = above.pop() ?? ''
  chosen.value = from && `command:${from.id}`
  input.value?.focus()
}
function begin(): void {
  path.value = []
  above = []
  text.value = ''
  search.reset()
  chosen.value = asking.value = undefined
}
function clear(): void {
  text.value = ''
  input.value?.focus()
}
function again(): void {
  search.retry()
  input.value?.focus()
}

function start(): void {
  began.value = false
  begin()
  text.value = props.initialText ?? ''
}
watch(open, (now) => { if (now) start() })
// After the modal: the field is focused in it, and what it began with is replaced by the next letter.
watch(open, (now) => { if (now && !props.inline) { input.value?.focus(); input.value?.select() } }, { flush: 'post' })
onMounted(() => { if (props.inline || open.value) start() })
onBeforeUnmount(() => { clearTimeout(justAsked); clearTimeout(forgotten) })

// Another one is read from its beginning.
watch(() => marked.value?.id, () => { if (preview.value) preview.value.scrollTop = 0 }, { flush: 'post' })

const optionId = (index: number): string => `${uid}-option-${index}`
const indexOf = (row: PaletteRow): number => rows.value.indexOf(row)
const reveal = (index: number): void => document.getElementById(optionId(index))?.scrollIntoView({ block: 'nearest' })

/** Tab goes round in it: from its last Button a browser leaves the page, and what is typed next goes nowhere. */
function onTab(event: KeyboardEvent): void {
  if (props.inline || !dialog.value) return
  const stops = controlsIn(dialog.value).filter(({ tabIndex }) => tabIndex >= 0)
  const at = stops.indexOf(document.activeElement as HTMLElement)
  event.preventDefault()
  stops.at((at + (event.shiftKey ? -1 : 1)) % stops.length)?.focus()
}
/** A press on a row or beside the controls leaves the focus where it is: in the field. */
function onMousedown(event: MouseEvent): void {
  if (!(event.target as Element).closest('input, button:not([role="option"])')) event.preventDefault()
}

// Arrows, Home, End, Enter and Backspace, and Escape inside a level; else Escape is the dialog's own.
function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === 'Tab') return onTab(event)
  // A Button in it (Cancel, Try again) keeps its own keys.
  if (event.target !== input.value && ['Enter', 'Backspace'].includes(event.key)) return
  if (event.key === 'Enter') {
    if (!event.repeat) {
      // The rows of the text before, or none yet while somebody still searches: it waits for the answer.
      if (waiting.value ? isAhead(marked.value, typed.value) : !marked.value && search.open.value.length > 0) pressed = true
      else if (marked.value) run(marked.value)
    }
  } else if (event.key === 'Escape' && asking.value !== undefined) asking.value = undefined
  else if (level.value && (event.key === 'Escape' || (event.key === 'Backspace' && text.value === '' && !event.repeat))) up()
  else {
    if ((event.key === 'Home' || event.key === 'End') && text.value !== '') return
    const next = moveActive(active.value, rows.value.length, event.key)
    if (next === undefined) return
    // From a Button back into the list: Enter means the marked row again.
    if (event.target !== input.value) input.value?.focus()
    chosen.value = rows.value[next]?.id
    pressed = false
    reveal(next)
  }
  event.preventDefault()
  event.stopPropagation()
}
/** A finger that begins to scroll marks nothing, nor does a mouse that rests over rows that are about to go. */
function onPointermove(event: PointerEvent, row: PaletteRow): void {
  if (event.pointerType !== 'touch' && !waiting.value) chosen.value = row.id
}
</script>

<template>
  <dialog ref="dialog" class="ui-command-palette" v-bind="bind" :data-inline="inline || undefined" :data-preview="$slots.preview ? '' : undefined" :data-bare="bare || undefined" :aria-label="t('ui.commandPalette')" @keydown="onKeydown" @mousedown="onMousedown">
    <div class="ui-command-palette__search">
      <Button v-if="level" variant="ghost" size="sm" class="ui-command-palette__back" :label="`${t('ui.paletteBack')}, ${level.label}`" @click="up"><template #icon><Icon name="arrow-left" /></template>{{ level.label }}</Button>
      <Icon v-else :name="slow ? 'loader-circle' : 'search'" :busy="slow" class="ui-command-palette__icon" />
      <input
        ref="input"
        v-model="text"
        class="ui-command-palette__input"
        type="text"
        name="palette"
        role="combobox"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        enterkeyhint="go"
        :autofocus="!inline"
        aria-autocomplete="list"
        :aria-expanded="rows.length > 0"
        :aria-controls="rows.length > 0 ? `${uid}-list` : undefined"
        :aria-activedescendant="active >= 0 ? optionId(active) : undefined"
        :aria-label="level?.label ?? t('ui.commandPalette')"
        :placeholder="level ? t('ui.paletteChoose') : placeholder ?? t('ui.paletteSearch')"
      >
      <Button v-if="text !== ''" variant="ghost" size="sm" class="ui-command-palette__clear" :label="t('ui.clearSearch')" @click="clear"><template #icon><Icon name="x" /></template></Button>
      <Button v-if="!inline" variant="ghost" size="sm" class="ui-command-palette__cancel" @click="close">{{ t('ui.cancel') }}</Button>
    </div>
    <!-- tabindex: browsers make a scrolling box a tab stop, and this one has no name. -->
    <div ref="list" class="ui-command-palette__list ui-fade-end" tabindex="-1">
      <EmptyState v-if="nothing" class="ui-command-palette__nothing" kind="filtered" :query="answered">
        <template v-if="instead.length === 0" #action><Button size="sm" @click="clear">{{ t('ui.clearSearch') }}</Button></template>
      </EmptyState>
      <!-- A listbox only while it owns an option. -->
      <div v-if="rows.length > 0" :id="`${uid}-list`" role="listbox" class="ui-command-palette__rows" :aria-label="t('ui.results')" :data-icons="icons || $slots.mark ? '' : undefined">
        <div v-for="section in sections" :key="section.key" role="group" class="ui-command-palette__group" :aria-labelledby="section.label ? `${uid}-${section.key}` : undefined">
          <div v-if="section.label" :id="`${uid}-${section.key}`" role="presentation" class="ui-command-palette__heading">{{ section.label }}</div>
          <PaletteOption v-for="row in section.rows" :id="optionId(indexOf(row))" :key="row.id" :row="row" :text="row.command ? typed : answered" :active="indexOf(row) === active" :asking="asking === row.id" :href="hrefOf(row)" @pointermove="onPointermove($event, row)" @click="onPress($event, row)">
            <template v-if="$slots.mark && row.pick" #mark><slot name="mark" :pick="row.pick" /></template>
          </PaletteOption>
        </div>
      </div>
    </div>
    <!-- Outside of what scrolls, or a kind of record that could not be searched would be missed. -->
    <div class="ui-command-palette__state">
      <p v-if="late" class="ui-command-palette__line"><Icon name="loader-circle" size="sm" busy />{{ t('ui.paletteLate', { what: late }) }}</p>
      <p v-if="failed" class="ui-command-palette__line" data-failed><Icon name="circle-exclamation-point" size="sm" /><span>{{ t('ui.paletteFailed', { what: failed }) }}</span><Button size="sm" @click="again">{{ t('ui.retry') }}</Button></p>
    </div>
    <!-- Seen beside the list, not read: the option says the same in words. -->
    <div v-if="$slots.preview" ref="preview" class="ui-command-palette__preview" tabindex="-1" aria-hidden="true"><div inert><slot name="preview" :pick="marked?.pick" :command="marked?.command" /></div></div>
    <p class="ui-visually-hidden" role="status">{{ spoken }}</p>
    <div class="ui-command-palette__keys" aria-hidden="true">
      <span><Kbd keys="arrowup" /><Kbd keys="arrowdown" />{{ t('ui.paletteMove') }}</span>
      <span :data-off="!marked || undefined"><Kbd keys="enter" />{{ verb }}</span>
      <span class="ui-command-palette__leave"><Kbd keys="escape" />{{ t(asking !== undefined ? 'ui.cancel' : level ? 'ui.paletteBack' : 'ui.close') }}</span>
    </div>
  </dialog>
</template>

<style scoped src="./CommandPalette.css"></style>
