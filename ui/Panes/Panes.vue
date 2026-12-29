<script lang="ts">
export type { MainPane, PaneName, Room, SidePane, SizedPane } from './panes'
</script>

<script setup lang="ts">
// Panes: a list, what is open from it, and what belongs to that, side by side. How much room it has
// itself decides, not the screen: with room for two the list goes while the side one is there, with
// less one of them lies over the main one, and on a phone there is one at a time with a way back. The
// person can drag their widths, and they are kept.
import { computed, onBeforeUnmount, onBeforeUpdate, onMounted, provide, ref, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useShortcuts, type Shortcut } from '../shortcuts'
import Pane, { type Place } from './Pane.vue'
import PaneRule from './PaneRule.vue'
import { useBack } from './back'
import { useCover } from './cover'
import { mainMin, measureOf, panesKey, roomOf, widthsOf, type MainPane, type PaneName, type Side, type SidePane, type SizedPane, type Ways } from './panes'

const props = withDefaults(defineProps<{
  /** What one chooses from. Leave it out for a page with details beside it. */
  list?: SizedPane | undefined
  main: MainPane
  /** What belongs to the open one: details, a thread. It is there while its slot is. */
  side?: SidePane | undefined
  /** Which one lies over the main one where not all fit. */
  over?: Side | undefined
  /** On a phone. opened: what was opened lies over the whole screen, the bars of the application, too. always: so does the first one, on a page that was opened itself. */
  covers?: 'opened' | 'always' | undefined
  /** The key in localStorage that keeps the widths and what was put away. */
  remember?: string | undefined
}>(), { over: 'side' })
const emit = defineEmits<{
  /** The person closed a pane that `closes`: take away what was open in it. */
  close: [name: PaneName]
}>()
/** The one the person is in: on a phone the one that is seen, and `side` where it lies over the main one. */
const at = defineModel<PaneName>()
const slots = defineSlots<Partial<Record<PaneName, (scope: { room: 'wide' | 'medium' | 'narrow' }) => unknown>>>()
const { t } = useI18n()
const uid = useId()
const root = useTemplateRef<HTMLElement>('root')

// ---- How much room there is, in rem ----
const width = ref(0)
const screen = ref(0)
const least = computed(() => props.main.min ?? mainMin)
const measures = computed(() => ({ ...(props.list && { list: measureOf('list', props.list) }), ...(props.side && { side: measureOf('side', props.side) }) }))
const room = computed(() => roomOf(width.value, least.value, measures.value, props.over))
/** The screen itself has room for one alone, not only the place it stands in. */
const phone = computed(() => room.value === 'narrow' && roomOf(screen.value, least.value, measures.value, props.over) === 'narrow')
let observer: ResizeObserver | undefined
function measure(): void {
  const box = root.value
  if (!box) return
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  screen.value = window.innerWidth / rem
  width.value = box.clientWidth / rem
}
onMounted(() => {
  measure()
  observer = new ResizeObserver(measure)
  observer.observe(root.value!)
})
onBeforeUnmount(() => observer?.disconnect())

// ---- What the person made of it, kept in this browser ----
interface Kept { list?: number | undefined; side?: number | undefined; away?: Side[] | undefined }
const kept = ref<Kept>(read())
// A browser may block the storage: then it begins as it is given.
function read(): Kept {
  try {
    const found: unknown = props.remember ? JSON.parse(localStorage.getItem(props.remember) ?? '{}') : {}
    return typeof found === 'object' && found !== null ? found : {}
  } catch { return {} }
}
function keep(change: Kept): void {
  kept.value = { ...kept.value, ...change }
  try { if (props.remember) localStorage.setItem(props.remember, JSON.stringify(kept.value)) } catch { /* as above */ }
}
const isAway = (name: Side): boolean => props[name]?.folds === true && (kept.value.away?.includes(name) ?? false)
function putAway(name: Side, away: boolean): void {
  // Out of the person's hands: with less room it must not come back over the main one by itself.
  if (away && at.value === name) at.value = 'main'
  if (away !== isAway(name)) keep({ away: [...(kept.value.away ?? []).filter((each) => each !== name), ...(away ? [name] : [])] })
}

// ---- Where each of them stands ----
const all = ['list', 'main', 'side'] as const
/** Vue tells nobody when a slot comes or goes, so it is asked before every drawing. */
const filledNow = (): PaneName[] => all.filter((name) => slots[name] !== undefined)
const filled = ref(filledNow())
onBeforeUpdate(() => {
  const now = filledNow()
  if (now.join() === filled.value.join()) return
  hold()
  filled.value = now
})
const there = computed(() => all.filter((name) => name === 'main' || (props[name] !== undefined && filled.value.includes(name))))
const here = computed<PaneName>(() => (at.value && there.value.includes(at.value) ? at.value : there.value[0]!))
/** Not all fit, and the one that is called when it is needed is there now. */
const lies = ref(false)
const called = (name: PaneName): boolean => room.value === 'medium' && name === props.over && lies.value
/** The side one takes the place of the list: what is open and what belongs to it are read together. Where not even these two fit, it lies over the main one. */
const trades = computed(() => called('side') && there.value.includes('list') && there.value.includes('side') && width.value >= least.value + measures.value.side!.min)
const places = computed(() => {
  const place = (name: PaneName): Place => {
    if (room.value === 'narrow') return name === here.value ? 'here' : there.value.indexOf(name) < there.value.indexOf(here.value) ? 'before' : 'after'
    if (name === 'main') return 'beside'
    if (trades.value) return name === 'side' ? 'beside' : 'away'
    if (room.value === 'medium' && name === props.over) return lies.value ? 'over' : 'away'
    return isAway(name) ? 'away' : 'beside'
  }
  return { list: place('list'), main: place('main'), side: place('side') }
})
const isSeen = (name: PaneName): boolean => there.value.includes(name) && ['beside', 'over', 'here'].includes(places.value[name])

const drag = ref<{ name: Side; width: number }>()
const want = (name: Side, { size }: { size: number }): number => (drag.value?.name === name ? drag.value.width : undefined) ?? kept.value[name] ?? size
const beside = computed(() => (['list', 'side'] as const).flatMap((name) => {
  const measure = measures.value[name]
  return measure && there.value.includes(name) && places.value[name] === 'beside' ? [{ name, ...measure, want: want(name, measure) }] : []
}))
const widths = computed(() => {
  const all = widthsOf(width.value, least.value, beside.value)
  // Dragged that far it is put away, and seen to be, but one still has hold of it.
  if (drag.value?.width === 0) all[drag.value.name] = 0
  return all
})
const limit = (name: Side): number => {
  const { max } = measures.value[name]!
  return width.value <= 0 ? max : Math.max(widths.value[name], Math.min(max, width.value - least.value - widths.value[name === 'list' ? 'side' : 'list']))
}
/** What one has when it lies over the main one, or on its way out. */
const ownWidth = (name: Side): string => { const measure = measures.value[name]; return measure ? `${want(name, measure) || measure.size}rem` : '0px' }

// ---- Going from one to the other ----
/** A button of the page that opened one: closed, it gives the focus back to it. */
const callers = new Map<PaneName, HTMLElement>()
const before = (name: PaneName): PaneName | undefined => there.value[there.value.indexOf(name) - 1]
function open(name: PaneName): void {
  const caller = document.activeElement
  if (caller instanceof HTMLElement && caller !== document.body && !root.value?.contains(caller)) callers.set(name, caller)
  else callers.delete(name)
  ask(name)
  // Also for the main one: a page whose model says `side` before and after hears of no change, and the list would stay over what was chosen in it.
  if (room.value === 'medium') lies.value = name === props.over
  if (name !== 'main' && room.value !== 'narrow' && places.value[name] === 'away') putAway(name, false)
  at.value = name
}
function close(name: PaneName): void {
  closed = name
  // As long as `asked`: a page that has it in its address answers after its router.
  setTimeout(() => { if (closed === name) closed = undefined }, 100)
  const to = before(name) ?? 'main'
  const lay = called(name)
  if (name !== 'main' && !lay && room.value !== 'narrow' && !(name === 'side' && props.side?.closes)) return putAway(name, true)
  lies.value = false
  at.value = lay || name === 'list' ? 'main' : to
  if (name === 'side' && props.side?.closes) emit('close', name)
}
watch(at, (name) => {
  ask(name)
  if (room.value === 'medium') lies.value = name === props.over
  if (name !== undefined && name !== 'main' && room.value !== 'narrow' && name !== (room.value === 'medium' ? props.over : undefined)) putAway(name, false)
})

/** The pane that holds the focus. */
const inside = ref<PaneName>()
const parts = new Map<PaneName, InstanceType<typeof Pane>>()
const part = (name: PaneName) => (each: unknown): void => { if (each) parts.set(name, each as InstanceType<typeof Pane>); else parts.delete(name) }
const holder = (): PaneName | undefined => [...parts].find(([, { holds }]) => holds(document.activeElement))?.[0]

// Another room: the one the person is in stays on the screen, and nothing moves.
const moves = ref(false)
let settles = 0
let stayed: PaneName | undefined
watch(room, (now) => {
  const held = stayed = holder()
  // Who is in the list keeps it.
  if (now === 'medium') lies.value = held === props.over || (props.over === 'side' && at.value === 'side' && held !== 'list')
  if (now === 'narrow' && held && held !== here.value) at.value = held
  settle()
}, { flush: 'pre' })
watch(room, () => {
  // What it was on in the head is not needed at this width.
  if (stayed && document.activeElement === document.body) void parts.get(stayed)?.focus()
}, { flush: 'post' })
/** Whatever changes now stands at once. */
function settle(): void {
  moves.value = false
  cancelAnimationFrame(settles)
  settles = requestAnimationFrame(() => { settles = requestAnimationFrame(() => { moves.value = true }) })
}
onMounted(settle)
onBeforeUnmount(() => cancelAnimationFrame(settles))

// The focus goes along: into the pane the person asked for, and back to where they were when it leaves.
// One that comes for another reason, with its data or with more room, takes nothing.
let asked: PaneName | undefined
let closed: PaneName | undefined
function ask(name: PaneName | undefined): void {
  asked = name
  // Longer than the page needs to answer a change of the model.
  setTimeout(() => { if (asked === name) asked = undefined }, 100)
}
const seen = computed(() => there.value.filter(isSeen))
/** Where the focus was before the page was drawn anew: in a pane, or on the line between two. */
let held: PaneName | 'line' | undefined
const cameFrom = new Map<PaneName, PaneName>()
function hold(): void { held ??= holder() ?? (document.activeElement !== root.value && root.value?.contains(document.activeElement) ? 'line' : undefined) }
watch(seen, hold, { flush: 'pre' })
watch(seen, (now, was) => {
  const had = held
  held = undefined
  const came = now.find((name) => !was.includes(name))
  const left = was.find((name) => !now.includes(name))
  if (came === undefined && left === undefined) return
  const lost = had !== undefined && (had === 'line' ? left !== undefined : !now.includes(had))
  if (came !== undefined && (came === asked || (lost && (left === undefined || closed !== left)))) {
    if (had !== undefined && had !== 'line') cameFrom.set(came, had)
    void parts.get(came)?.focus(came === 'list' || (left !== undefined && all.indexOf(came) < all.indexOf(left)))
  } else if (lost && left !== undefined) {
    // What was chosen in it is read now; closed, it gives the focus back.
    const chose = asked === 'main' && closed !== left
    const caller = chose ? undefined : callers.get(left)
    if (caller?.isConnected) { caller.focus(); closed = undefined; return }
    const to = chose ? 'main' : cameFrom.get(left) ?? 'main'
    void parts.get(now.includes(to) ? to : 'main')?.focus(!chose, left)
  }
  closed = undefined
}, { flush: 'post' })

function onFocusin(): void {
  inside.value = holder()
  if (inside.value === 'main') dismiss()
  else if (inside.value === 'side') passList('side')
}
/** Somebody goes on in the main one: what lies over it goes, for good where it `closes`, and the page hears of it. */
function dismiss(): void {
  if (places.value.list === 'over') close('list')
  else if (places.value.side === 'over') close('side')
}
/** A list that lies over the main one goes as well when somebody goes on beside it: in the side one, where they stay, or elsewhere on the page. */
function passList(to: PaneName): void {
  if (places.value.list !== 'over') return
  if (to !== 'side') return close('list')
  lies.value = false
  at.value = 'side'
}
function onPress({ target }: PointerEvent): void {
  // What hangs over the page, a menu or a dialog, belongs to whoever opened it.
  if (!(target instanceof Element) || target.closest('dialog, [popover]')) return
  const pane = [...parts].find(([, { holds }]) => holds(target))?.[0]
  if (pane === 'side' || !root.value?.contains(target)) passList(pane ?? 'main')
}
onMounted(() => document.addEventListener('pointerdown', onPress, true))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPress, true))

const labelOf = (name: PaneName): string => props[name]?.label ?? ''
const waysOf = (name: PaneName): Ways => {
  const back = before(name)
  if (room.value === 'narrow') return { back, side: name === 'main' && there.value.includes('side') && props.side?.closes !== true }
  if (name === 'main') return { list: there.value.includes('list') && !isSeen('list'), side: there.value.includes('side') && !isSeen('side') && props.side?.closes !== true && props.side?.called !== 'page' }
  const closes = called(name) || (name === 'side' && props.side?.closes === true)
  return { close: closes, fold: !closes && props[name]?.folds === true }
}
provide(panesKey, { labelOf, waysOf, open, close })

const rtl = (): boolean => root.value !== null && getComputedStyle(root.value).direction === 'rtl'
useShortcuts(() => t('ui.panes'), () => {
  const name = inside.value
  const closes = name !== undefined && (called(name) || (name === 'side' && props.side?.closes === true))
  const back = name === undefined ? undefined : called(name) ? 'main' : before(name)
  // Put away or not on the screen it is no way back, and Escape belongs to whoever else wants it.
  const goes = back !== undefined && (room.value === 'narrow' || isSeen(back))
  return [
    ...(!goes || name === undefined ? [] : [{ keys: 'escape', label: t('ui.paneBack', { pane: labelOf(back) }),
      // Also while one writes in it: the field has had its turn. From one that stays, only a button goes back.
      ...(closes && { inFields: true as const }),
      run: () => {
        if (places.value[name] === 'beside' && !closes) void parts.get(back)?.focus(true)
        else close(name)
      },
    }] satisfies Shortcut[]),
    ...(name === 'list' && places.value.list !== 'here' ? [{ keys: rtl() ? 'arrowleft' : 'arrowright', label: t('ui.paneInto', { pane: labelOf('main') }), run: () => { void parts.get('main')?.focus() } }] satisfies Shortcut[] : []),
  ]
}, { scope: root })

// ---- On a phone: Back, and the whole screen ----
const note = useBack({
  id: uid, phone: () => phone.value, depth: () => there.value.indexOf(here.value),
  go(depth, drawn) {
    const to = there.value[depth]
    if (drawn) settle()
    if (to !== undefined && to === before(here.value)) close(here.value)
    else if (to !== undefined) open(to)
  },
})
const { state: covered, frame } = useCover(root, () => phone.value && (props.covers === 'always' || (props.covers === 'opened' && here.value !== there.value[0])))

/** Its slot is gone: it goes out with the width it had, and nobody can press it on its way. */
function leave(element: Element): void {
  (element as HTMLElement).style.width = `${(element as HTMLElement).offsetWidth}px`
  element.setAttribute('inert', '')
}

function drop(name: Side, to: number | undefined): void {
  drag.value = undefined
  if (to === 0) { if (called(name)) close(name); else putAway(name, true) }
  else if (to !== undefined) keep({ [name]: Math.round(to * 100) / 100 })
}
defineExpose({ open, close, room, isSeen })
</script>

<template>
  <div ref="root" class="ui-panes" :data-room="room" :data-moves="moves || undefined" :data-dragging="drag !== undefined || undefined" :data-covers="covered && `${covers} ${covered}`"
    :style="{ '--_top': `${frame.top}px`, '--_bottom': `${frame.bottom}px`, '--_line': `${frame.line}px`, '--_list': `${widths.list}rem`, '--_side': `${widths.side}rem`, '--_own-list': ownWidth('list'), '--_own-side': ownWidth('side') }" @focusin="onFocusin" @focusout="inside = undefined" @pointerdown.capture="note" @keydown.capture="note" @mousedown.self.prevent>
    <template v-if="list && $slots.list">
      <Pane :id="`${uid}-list`" :ref="part('list')" name="list" :pane="list" :place="places.list" :ways="waysOf('list')"><slot name="list" :room="room" /></Pane>
      <PaneRule v-if="places.list === 'beside'" side="list" :pane="list.label" :controls="`${uid}-list`" :value="widths.list" :min="measures.list!.min" :max="limit('list')" :folds="list.folds === true"
        @drag="drag = { name: 'list', width: $event }" @drop="drop('list', $event)" @reset="keep({ list: undefined })" />
    </template>
    <Pane :ref="part('main')" name="main" :pane="main" :place="places.main" :ways="waysOf('main')" @pointerdown.capture="dismiss"><slot name="main" :room="room" /></Pane>
    <PaneRule v-if="side && $slots.side && places.side === 'beside'" side="side" :pane="side.label" :controls="`${uid}-side`" :value="widths.side" :min="measures.side!.min" :max="limit('side')" :folds="side.folds === true"
      @drag="drag = { name: 'side', width: $event }" @drop="drop('side', $event)" @reset="keep({ side: undefined })" />
    <!-- A page that hears only now how little room there is takes its details away at once: nobody has seen them. -->
    <Transition name="ui-pane" :css="moves" @before-leave="leave">
      <Pane v-if="side && $slots.side" :id="`${uid}-side`" :ref="part('side')" name="side" :pane="side" :place="places.side" :ways="waysOf('side')"><slot name="side" :room="room" /></Pane>
    </Transition>
  </div>
</template>

<style scoped src="./Panes.css"></style>
