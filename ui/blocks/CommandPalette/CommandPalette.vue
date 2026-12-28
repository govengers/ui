<script setup lang="ts">
// CommandPalette: the Cmd/Ctrl+K dialog. Empty, it offers the recent picks and the quick actions
// of the agent action registry; typing searches every group (one livewire query each, newest
// answer wins) and filters the actions. One keydown handler on the dialog runs the keyboard.
import { computed, onMounted, onScopeDispose, ref, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveConnection, useLivePair, useLiveStatus } from '@/api/vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import { boundActions, type BoundAction } from '../../agent/registry'
import { highlight, moveActive } from '../../listbox'
import { addRecent, defaultStorage, humanize, matchActions, readRecent, recentKey, removeRecent, writeRecent, type PaletteGroup, type PaletteResult, type RecentPick } from './palette'

const props = withDefaults(defineProps<{
  groups: PaletteGroup[]
  /** The key that opens it with Cmd or Ctrl; empty for none. */
  hotkey?: string | undefined
  /** The localStorage key prefix of the recent picks, the pair's identity is appended; empty keeps none. */
  storageKey?: string | undefined
  placeholder?: string | undefined
  /** What the field holds when it opens: a search that something on the page already began. */
  initialText?: string | undefined
  /** Shown in the page flow without showModal(): no backdrop, no focus trap. Docs and previews only. */
  inline?: boolean | undefined
}>(), { hotkey: 'k', storageKey: 'ui.palette.recent' })

const emit = defineEmits<{ select: [pick: RecentPick] }>()
defineSlots<{
  /** Beside the list, from 48rem: what the marked result is. Without a marked result `pick` is undefined. */
  preview?: (scope: { pick: RecentPick | undefined }) => unknown
}>()
const open = defineModel<boolean>('open', { default: false })

interface Option {
  id: string
  icon: IconName
  label: string
  hint: string | undefined
  /** The action's livewire call name, as data-action (D23). */
  action?: string | undefined
  /** A mutating action: never the default option, Enter runs it only after an arrow chose it. */
  mutating?: boolean | undefined
  /** The result behind it; an action has none. */
  pick?: RecentPick | undefined
  run: () => void
}
interface Section {
  key: string
  label: string
  options: Option[]
  state: 'ready' | 'loading' | 'failed'
}

const { t } = useI18n()
const uid = useId()
const connection = useLiveConnection()
const pair = useLivePair()
const status = useLiveStatus()
const dialog = ref<HTMLDialogElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const text = ref('')
/** The active option's id, kept by id so an answer arriving above it does not move it under the user. */
const activeId = ref<string>()
const storage = defaultStorage()
// An ended connection (logout, 4401) has no identity to show picks of.
const storageKey = computed(() => (status.value === 'ended' ? '' : recentKey(props.storageKey ?? '', pair.value.identity)))
const recent = ref<RecentPick[]>([])
watch(storageKey, (key) => (recent.value = key ? readRecent(storage, key) : []), { immediate: true })
// The runtime removes an ended identity's snapshots (livewire D66); its recent picks go with
// them. Each pair is followed until the palette unmounts, also after a newer pair replaced it.
const stops: Array<() => void> = []
watch(pair, (current) => {
  const key = recentKey(props.storageKey ?? '', current.identity)
  if (key) stops.push(current.connection.onStatus((changed) => changed === 'ended' && removeRecent(storage, key)))
}, { immediate: true })
const found = shallowRef<Record<string, { state: Section['state']; results: PaletteResult[] }>>({})

// Searches: 150 ms after the last key, every group at once; a newer text aborts the older reads.
let debounce: ReturnType<typeof setTimeout> | undefined
/** An answer takes long enough to say that it is on its way; a quick one would only make headings flash. */
const slow = ref(false)
let patience: ReturnType<typeof setTimeout> | undefined
let controller: AbortController | undefined
watch(text, (value) => {
  clearTimeout(debounce)
  clearTimeout(patience)
  slow.value = false
  controller?.abort()
  activeId.value = undefined
  if (value.trim() === '') {
    found.value = {}
    return
  }
  found.value = Object.fromEntries(props.groups.map((group) => [group.key, { state: 'loading' as const, results: found.value[group.key]?.results ?? [] }]))
  debounce = setTimeout(() => search(value.trim()), 150)
  patience = setTimeout(() => { slow.value = true }, 400)
})

// The end of the connection or a new pair (logout, 4401, account switch): nothing typed or
// found for the old identity stays, and no search of it answers.
watch([connection, () => status.value === 'ended'], () => {
  clearTimeout(debounce)
  controller?.abort()
  text.value = ''
  found.value = {}
})

function search(query: string): void {
  const current = new AbortController()
  controller = current
  for (const group of props.groups) {
    group.search(connection.value, query, current.signal).then(
      (results) => settle(group.key, current, { state: 'ready', results }),
      () => settle(group.key, current, { state: 'failed', results: [] }),
    )
  }
}

function settle(key: string, from: AbortController, entry: { state: Section['state']; results: PaletteResult[] }): void {
  if (from !== controller || from.signal.aborted) return
  found.value = { ...found.value, [key]: entry }
}

function pick(group: string, result: PaletteResult): void {
  const entry: RecentPick = { group, ...result }
  // Only under a key: the watch on the key is what drops the picks at the end or for a new identity.
  if (storageKey.value) {
    recent.value = addRecent(recent.value, entry)
    writeRecent(storage, storageKey.value, recent.value)
  }
  close()
  emit('select', entry)
}

function runAction(action: BoundAction): void {
  close()
  void action.run({})
}

const actionOptions = computed<Option[]>(() => matchActions(boundActions(), text.value).slice(0, 8).map((action) => ({
  id: `action:${action.name}`, icon: 'zap', label: humanize(action.name), hint: action.description, action: action.name, mutating: action.mutating, run: () => runAction(action),
})))

const sections = computed<Section[]>(() => {
  const empty = text.value.trim() === ''
  const groupLabel = (key: string): string => props.groups.find((group) => group.key === key)?.label ?? key
  const out: Section[] = []
  if (empty && recent.value.length > 0) {
    out.push({ key: 'recent', label: t('ui.recent'), state: 'ready', options: recent.value.map((entry) => ({
      id: `recent:${entry.group}:${entry.id}`, icon: 'rotate-ccw-clock', label: entry.label, hint: entry.hint ?? groupLabel(entry.group), pick: entry, run: () => pick(entry.group, entry),
    })) })
  }
  // Typed text: the results first, so Enter opens the top hit rather than running an action.
  if (!empty) {
    for (const group of props.groups) {
      const entry = found.value[group.key] ?? { state: 'loading' as const, results: [] }
      out.push({ key: group.key, label: group.label, state: entry.state, options: entry.results.map((result) => ({
        id: `${group.key}:${result.id}`, icon: 'arrow-right', label: result.label, hint: result.hint, pick: { group: group.key, ...result }, run: () => pick(group.key, result),
      })) })
    }
  }
  if (actionOptions.value.length > 0) out.push({ key: 'actions', label: t('ui.quickActions'), state: 'ready', options: actionOptions.value })
  return out
})
const options = computed(() => sections.value.flatMap((section) => section.options))
/** A group that has nothing to show stands there only while it keeps somebody waiting, or failed. */
const shown = computed(() => sections.value.filter((section) => section.options.length > 0 || section.state === 'failed' || (section.state === 'loading' && slow.value)))
const optionId = (index: number): string => `${uid}-option-${index}`
const indexOf = (option: Option): number => options.value.indexOf(option)
const active = computed(() => options.value.findIndex((option) => option.id === activeId.value))
const marked = computed(() => options.value[active.value]?.pick)
const searching = computed(() => sections.value.some((section) => section.state === 'loading'))
const failed = computed(() => sections.value.filter((section) => section.state === 'failed').map((section) => section.label))
// A failed group says so in its heading; "No results" beside it would claim what nobody knows.
const nothing = computed(() => text.value.trim() !== '' && options.value.length === 0 && !searching.value && failed.value.length === 0)
/** Said outside the listbox, which may own options and groups only. */
const spoken = computed(() => {
  if (failed.value.length > 0) return `${failed.value.join(', ')}: ${t('ui.searchFailed')}`
  return nothing.value ? `${t('ui.noResults')}. ${t('ui.paletteNoResultsHint')}` : ''
})
// Typing (or a paste) makes the first option active once no group above it, nor its own, still
// searches: an answer above could push it down, and Enter would run an action instead of opening
// a result. Later groups cannot move it, so one slow group does not keep Enter dead. A mutating
// action is never the default: Enter on a text no result matches must not change data.
const settledFirst = computed(() => {
  for (const section of sections.value) {
    if (section.state === 'loading') return undefined
    const first = section.options.find((option) => option.mutating !== true)
    if (first !== undefined) return first.id
  }
  return undefined
})
watch([options, settledFirst], () => {
  if (text.value.trim() === '' || active.value >= 0) return
  activeId.value = settledFirst.value
})

// One handler on the dialog: arrows, Home, End and Enter; Escape is the dialog's own cancel.
function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return
  if (event.key === 'Enter') {
    event.preventDefault()
    event.stopPropagation()
    options.value[active.value]?.run()
    return
  }
  const next = moveActive(active.value, options.value.length, event.key)
  if (next === undefined || ((event.key === 'Home' || event.key === 'End') && text.value !== '')) return
  event.preventDefault()
  event.stopPropagation()
  activeId.value = options.value[next]?.id
  document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' })
}

function close(): void {
  input.value?.blur()
  open.value = false
}

function sync(value: boolean): void {
  const element = dialog.value
  if (props.inline) return
  if (value && element && !element.open) {
    text.value = props.initialText ?? ''
    activeId.value = undefined
    element.showModal()
    input.value?.focus()
    input.value?.select()
  } else if (!value && element?.open) {
    element.close()
  }
}
watch(open, sync, { flush: 'post' })
onMounted(() => sync(open.value))

function onGlobalKey(event: KeyboardEvent): void {
  if (!props.hotkey || event.isComposing || event.altKey || event.shiftKey || !(event.metaKey || event.ctrlKey)) return
  if (event.key.toLowerCase() !== props.hotkey.toLowerCase()) return
  event.preventDefault()
  open.value = !open.value
}
window.addEventListener('keydown', onGlobalKey)
onScopeDispose(() => {
  for (const stop of stops) stop()
  window.removeEventListener('keydown', onGlobalKey)
  clearTimeout(debounce)
  clearTimeout(patience)
  controller?.abort()
})

// A backdrop click closes only when the press started on the backdrop too (not a drag out of the input).
let pressedBackdrop = false
function onPointerdown(event: PointerEvent): void {
  pressedBackdrop = event.target === dialog.value
}
function onBackdropClick(event: MouseEvent): void {
  if (!props.inline && pressedBackdrop && event.target === dialog.value) close()
}
</script>

<template>
  <dialog
    ref="dialog"
    class="ui-command-palette"
    :open="inline || undefined"
    :data-inline="inline || undefined"
    :data-preview="$slots.preview ? '' : undefined"
    :aria-label="t('ui.commandPalette')"
    @close="open = false"
    @keydown="onKeydown"
    @pointerdown="onPointerdown"
    @click="onBackdropClick"
  >
    <div class="ui-command-palette__search">
      <Icon name="search" class="ui-command-palette__icon" />
      <input
        ref="input"
        v-model="text"
        class="ui-command-palette__input"
        type="text"
        name="palette"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        aria-autocomplete="list"
        :aria-expanded="options.length > 0"
        :aria-controls="options.length > 0 ? `${uid}-list` : undefined"
        :aria-activedescendant="active >= 0 ? optionId(active) : undefined"
        :aria-label="t('ui.commandPalette')"
        :placeholder="placeholder ?? t('ui.paletteSearch')"
      >
      <kbd class="ui-command-palette__kbd">Esc</kbd>
    </div>
    <!-- tabindex: browsers make a scrolling box a tab stop, and this one has no name. -->
    <div class="ui-command-palette__list" tabindex="-1" @mousedown.prevent>
      <!-- A listbox only while it owns an option; before that the headings alone show the search and its failure. -->
      <div :id="`${uid}-list`" :role="options.length > 0 ? 'listbox' : undefined" :aria-label="options.length > 0 ? t('ui.results') : undefined">
        <div v-for="section in shown" :key="section.key" role="group" class="ui-command-palette__group" :aria-labelledby="`${uid}-${section.key}`">
          <div :id="`${uid}-${section.key}`" role="presentation" class="ui-command-palette__heading">
            {{ section.label }}
            <Icon v-if="section.state === 'loading'" name="loader-circle" size="sm" class="ui-command-palette__spinner" />
            <span v-else-if="section.state === 'failed'" class="ui-command-palette__failed">{{ t('ui.searchFailed') }}</span>
          </div>
          <div
            v-for="option in section.options"
            :id="optionId(indexOf(option))"
            :key="option.id"
            role="option"
            class="ui-command-palette__option"
            :aria-selected="indexOf(option) === active"
            :data-action="option.action"
            @pointermove="activeId = option.id"
            @click="option.run()"
          >
            <Icon :name="option.icon" size="sm" class="ui-command-palette__option-icon" />
            <span class="ui-command-palette__label"><template v-for="(run, index) in highlight(option.label, text)" :key="index"><mark v-if="run.match" class="ui-command-palette__match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template></span>
            <span v-if="option.hint" class="ui-command-palette__hint">{{ option.hint }}</span>
          </div>
        </div>
      </div>
      <div v-if="nothing" class="ui-command-palette__nothing">
        <p>{{ t('ui.noResults') }}</p>
        <p class="ui-command-palette__nothing-hint">{{ t('ui.paletteNoResultsHint') }}</p>
      </div>
      <p v-else-if="options.length === 0 && text.trim() === ''" class="ui-command-palette__nothing">{{ t('ui.paletteEmpty') }}</p>
    </div>
    <!-- Seen beside the list, not read: the option says the same in words. -->
    <div v-if="$slots.preview" class="ui-command-palette__preview" aria-hidden="true" inert><slot name="preview" :pick="marked" /></div>
    <p class="ui-visually-hidden" role="status">{{ spoken }}</p>
    <p class="ui-command-palette__footer">{{ t('ui.paletteKeys') }}</p>
  </dialog>
</template>

<style scoped>
.ui-command-palette {
  width: calc(100% - 2 * var(--ui-space-4));
  max-width: 40rem;
  max-height: min(32rem, calc(100dvh - 2 * var(--ui-space-8)));
  margin: 12dvh auto auto;
  padding: 0;
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-raised);
  color: var(--ui-ink);
  box-shadow: var(--ui-shadow-lg);
}
.ui-command-palette[open] { display: flex; flex-direction: column; }
.ui-command-palette[data-inline] { position: static; margin: 0; }
.ui-command-palette::backdrop { background: var(--ui-scrim); }
.ui-command-palette__search { display: flex; align-items: center; gap: var(--ui-space-3); padding: 0 var(--ui-space-4); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.ui-command-palette__icon { flex: none; color: var(--ui-muted); }
.ui-command-palette__input { flex: 1; min-width: 0; height: var(--ui-control-h-lg); padding: 0; border: 0; background: none; font-size: var(--ui-text-lg); }
.ui-command-palette__input:focus-visible { outline: none; }
.ui-command-palette__kbd, .ui-command-palette__footer { color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-command-palette__kbd { padding: 0 var(--ui-space-1); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-sm); }
.ui-command-palette__list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: var(--ui-space-2); }
.ui-command-palette__group + .ui-command-palette__group { margin-block-start: var(--ui-space-2); }
.ui-command-palette__heading {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  padding: var(--ui-space-1) var(--ui-space-2);
  color: var(--ui-muted);
  font-size: var(--ui-text-xs);
  font-weight: var(--ui-weight-semibold);
}
.ui-command-palette__failed { color: var(--ui-danger); font-weight: var(--ui-weight-normal); }
.ui-command-palette__option {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  min-height: var(--ui-control-h);
  padding: 0 var(--ui-space-2);
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}
.ui-command-palette__option[aria-selected="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
.ui-command-palette__option-icon { flex: none; color: var(--ui-muted); }
.ui-command-palette__label { flex: none; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-command-palette__match { background: none; color: inherit; font-weight: var(--ui-weight-semibold); }
.ui-command-palette__hint { flex: 1; min-width: 0; overflow: hidden; color: var(--ui-muted); font-size: var(--ui-text-sm); text-overflow: ellipsis; white-space: nowrap; }
.ui-command-palette__option[aria-selected="true"] :is(.ui-command-palette__hint, .ui-command-palette__option-icon) { color: inherit; }
.ui-command-palette__nothing { padding: var(--ui-space-6) var(--ui-space-2); color: var(--ui-muted); text-align: center; }
.ui-command-palette__nothing-hint { margin-block-start: var(--ui-space-1); font-size: var(--ui-text-sm); }
.ui-command-palette__footer { padding: var(--ui-space-2) var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
@media (prefers-reduced-motion: no-preference) {
  .ui-command-palette__spinner { animation: ui-command-palette-spin 1s linear infinite; }
}
@keyframes ui-command-palette-spin { to { transform: rotate(360deg); } }
/* With a preview, and on a phone, a row is narrow: what it is stands under the name, not behind it. */
@media (max-width: 48rem) {
  .ui-command-palette__option { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 var(--ui-space-3); padding-block: var(--ui-space-1); }
  :is(.ui-command-palette__label, .ui-command-palette__hint) { grid-column: 2; max-width: none; }
  .ui-command-palette__option:has(.ui-command-palette__hint) .ui-command-palette__option-icon { grid-row: span 2; }
  .ui-command-palette__preview { display: none; }
}
@media (min-width: 48.01rem) {
  /* The window keeps its size: the list may grow and shrink, the picture stands still. */
  .ui-command-palette[data-preview] { max-width: 60rem; height: min(36rem, calc(100dvh - 2 * var(--ui-space-8))); max-height: none; margin-block-start: max(var(--ui-space-8), 8dvh); }
  .ui-command-palette[data-preview][open] { display: grid; grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr) minmax(0, 1fr); }
  .ui-command-palette[data-preview] :is(.ui-command-palette__search, .ui-command-palette__footer) { grid-column: 1 / -1; }
  .ui-command-palette__preview { min-width: 0; min-height: 0; overflow: hidden; border-inline-start: var(--ui-border-width) solid var(--ui-divider); }
  .ui-command-palette[data-preview] .ui-command-palette__option { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 var(--ui-space-3); padding-block: var(--ui-space-1); }
  .ui-command-palette[data-preview] :is(.ui-command-palette__label, .ui-command-palette__hint) { grid-column: 2; max-width: none; }
  .ui-command-palette[data-preview] .ui-command-palette__option:has(.ui-command-palette__hint) .ui-command-palette__option-icon { grid-row: span 2; }
}
</style>
