<script setup lang="ts" generic="Item">
// DetailDrawer: one record of a list, looked at and changed without leaving it (D34). With the list in its `list`
// slot the record stands beside it where both have room (DetailBeside.vue), else it comes over the page in a Sheet. The
// steps are those of the list (`walk` of SearchTable) or of the ids the page has; what is shown is record.ts.
import { Comment, computed, Fragment, nextTick, onBeforeUnmount, onMounted, provide, ref, watch, type VNode } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import type { LiveTarget } from '@/api/runtime'
import { textIn, useAddress } from '../../address'
import { useBeyond } from '../../beyond'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Figure from '../../Figure/Figure.vue'
import { roomTaken } from '../../fit'
import { formatNumber } from '../../format'
import Icon from '../../Icon/Icon.vue'
import Sheet from '../../Sheet/Sheet.vue'
import { useShortcuts } from '../../shortcuts'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { errorText } from '../../submit'
import type { TableKey } from '../../Table/Table.vue'
import { stopOf } from '../../Table/useRowFocus'
import DetailBeside from './DetailBeside.vue'
import { useRecord } from './record'
import { walkOf, type Walk } from './walk'

const props = defineProps<{
  /** The open record's id; null is closed. Use v-model. */
  modelValue: TableKey | null
  /** What names the record: "Saltmarsh Coffee", "Invoice 2025-0412". */
  title?: string | ((item: Item) => string) | undefined
  /** The one or two numbers that a person opens it for. */
  figures?: ((item: Item) => InstanceType<typeof Figure>['$props'][]) | undefined
  /** The item read, e.g. `live['customers.item']`; subscribed while open. */
  target?: LiveTarget<{ id: string }, Item> | undefined
  /** The record as the page has it: all there is without a target, and what stands there until that one has answered. */
  item?: Item | undefined
  /** The steps through a list, over its pages too: `walk` of a SearchTable. */
  walk?: Walk | undefined
  /** Without a SearchTable: the ids of the rows, in their order. */
  ids?: readonly TableKey[] | undefined
  /** Said when there is no such record (any more): "There is no order SO-9999". */
  gone?: string | undefined
  /** The page of the record, a link in the head. */
  to?: RouteLocationRaw | ((id: TableKey) => RouteLocationRaw) | undefined
  /** The open record stands in the address as `item`: a link opens it, the way back closes it. */
  syncQuery?: boolean | undefined
  /** In the page flow, always open; docs and previews only. */
  inline?: boolean | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [id: TableKey | null]; close: [] }>()
const slots = defineSlots<{
  /** A Badge beside the name. */
  status?: (props: { item: Item }) => unknown
  default?: (props: { item: Item }) => unknown
  /** What is done with it, at the foot. */
  actions?: (props: { item: Item }) => unknown
  /** The list, with its toolbar and its pager. `beside`: there is room for a record beside it. `stands`: one stands there, until it has gone. */
  list?: (props: { beside: boolean; stands: boolean }) => unknown
}>()

const { t, locale } = useI18n()
const { shown, error, retry } = useRecord<Item>({ id: () => props.modelValue, target: () => props.target, known: () => props.item })
const item = computed(() => shown.value?.item)
const name = computed(() => (typeof props.title !== 'function' ? props.title : item.value === undefined ? undefined : props.title(item.value)))
/** Live errors have a code and no HTTP status. Only one that can pass gets a Retry. */
const refused = computed(() => {
  const code = error.value && 'code' in error.value ? error.value.code : undefined
  return !error.value ? undefined : code === 'not_found' ? 'not-found' : code === 'forbidden' ? 'no-access' : 'failed'
})
const figures = computed(() => (item.value === undefined ? [] : props.figures?.(item.value) ?? []))
const go = (id: TableKey | null): void => emit('update:modelValue', id)
/** The next one is on its way and the one before still stands there: a press now is meant for the next. */
function early(event: Event): void {
  if (!steps.value?.coming && (shown.value === undefined || props.modelValue === null || String(shown.value.id) === String(props.modelValue))) return
  if ((event.target as Element).closest('.ui-detail-drawer__list, .ui-detail-drawer__tools, [data-modal-close]')) return
  event.preventDefault()
  event.stopPropagation()
}

/** For this one there may be nothing to do: then there is no foot. */
const hasActions = (): boolean => item.value !== undefined && !refused.value && (slots.actions?.({ item: item.value }) as VNode[] | undefined ?? []).some(({ type, children }) => type !== Comment && !(type === Fragment && Array.isArray(children) && children.length === 0))

const steps = computed((): Walk | undefined => props.walk ?? (props.ids && walkOf(props.ids, props.modelValue, go)))
const whereabouts = computed(() => {
  const { at, of, left, elsewhere } = steps.value ?? {}
  if (left) return t('ui.leftList')
  if (elsewhere) return t('ui.notInRows')
  return at === undefined || of === undefined ? '' : t('ui.positionOf', { n: formatNumber(at + 1, locale.value), total: formatNumber(of, locale.value) })
})

// Where a press goes on, the next record comes from its side. With a key it stands there at once: who holds J down
// wants to see names, not ways.
const turn = ref<'next' | 'back'>()
function step(way: 'next' | 'previous', event?: Event): void {
  const move = steps.value?.[way]
  if (!move) return
  turn.value = event instanceof MouseEvent && event.detail > 0 ? (way === 'next' ? 'next' : 'back') : undefined
  onRow = isOnRow()
  move()
}
/** The arrow that was pressed turns, once its page takes long. */
const slow = ref(false)
watch(() => steps.value?.coming, (coming, _, onCleanup) => {
  slow.value = false
  if (!coming) return
  const timer = setTimeout(() => (slow.value = true), 400)
  onCleanup(() => clearTimeout(timer))
})
// The focus goes with every step. On a row it goes to the next one, so that Enter and the arrows lead on from there, also
// when that comes with another page and the old row is gone by then.
let onRow = false
const isOnRow = (): boolean => {
  const row = document.activeElement?.closest('.ui-detail-drawer__list [data-key]')
  return !!row && stopOf(row) === document.activeElement
}
watch(() => props.modelValue, (id) => {
  if (id !== null && (isOnRow() || (onRow && document.activeElement === document.body))) focusRow()
  onRow = false
}, { flush: 'post' })
// What is shown is drawn anew: if the focus stood in there, it is on the name after it, also where something (focus.ts) has
// handed it to a control of the next one. So it is from a button at the foot: the next Enter would put the next one on hold.
const record = ref<HTMLElement | null>(null)
const isAtFoot = (): boolean => document.activeElement?.closest('.ui-dialog__actions')?.closest('.ui-detail-drawer') === box.value
watch(() => shown.value?.id, async () => {
  // It begins at its head, however far the one before was read.
  for (let around = record.value?.parentElement; around && around !== box.value; around = around.parentElement) around.scrollTop = 0
  if (record.value?.contains(document.activeElement) !== true && !isAtFoot()) return
  await nextTick()
  if (document.activeElement === document.body || record.value?.contains(document.activeElement) || isAtFoot()) (heading.value ?? tools.value?.querySelector<HTMLElement>('button:enabled'))?.focus({ preventScroll: true })
})
const tools = ref<HTMLElement | null>(null)
/** The arrows of the head are up and down like the rows in the list. */
function onArrow(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
  event.preventDefault()
  step(event.key === 'ArrowDown' ? 'next' : 'previous')
}

/** The least a list and a record need side by side, in rem: with less than 34 for itself a Table gives each row a second line. */
const both = 56
const box = ref<HTMLElement | null>(null)
/** undefined until it is measured, so that nothing opens in the wrong place first. */
const beside = ref<boolean | undefined>(slots.list ? undefined : false)
/** What the record takes there, in px. */
const share = ref(0)
let observer: ResizeObserver | undefined
/** Somebody writes in the record. Its other place is another panel, and what is typed would not go along: it moves once they are done. */
const writing = (): boolean => record.value?.contains(document.activeElement) === true && document.activeElement!.matches('input, textarea, [contenteditable]')
let measure = (): void => {}
onMounted(() => {
  if (beside.value === false) return
  measure = () => {
    const width = box.value?.clientWidth ?? 0
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    share.value = Math.min(26 * rem, Math.max(20 * rem, 0.34 * width))
    if ((width > 0 && !writing()) || beside.value === undefined) beside.value = width >= both * rem
  }
  measure()
  observer = new ResizeObserver(measure)
  observer.observe(box.value!)
})
onBeforeUnmount(() => observer?.disconnect())
// The row over the list knows of it while no record is there: with one it is as high as before, and the row that was
// pressed is still under the pointer.
/** What somebody typed into a DescriptionList and could not save is there again when they come back to the record. */
provide('ui-drafts', new Map())
provide(roomTaken, () => (beside.value !== true || box.value?.querySelector(':scope > .ui-detail-beside') ? 0 : share.value + (parseFloat(getComputedStyle(box.value!).columnGap) || 0)))
defineExpose({ /** There is room for a record beside the list. */ beside: computed(() => beside.value === true) })
const link = computed(() => (props.modelValue === null || refused.value ? undefined : typeof props.to === 'function' ? props.to(props.modelValue) : props.to))

// From the lower edge of a phone it is as high as the highest it has shown: what was pressed to go on stays under the finger.
const least = ref(0)
watch(() => shown.value?.id, (_, before) => {
  if (before !== undefined && beside.value === false && !props.inline) least.value = Math.max(least.value, record.value?.offsetHeight ?? 0)
})
watch([() => props.modelValue === null, beside], () => (least.value = 0))

const heading = ref<HTMLElement | null>(null)
/** The name has scrolled away: it goes on in the head. */
const away = useBeyond(heading, 'top', () => 0)
const isOpen = computed(() => props.modelValue !== null)
/** Beside the list, and on its way out. What the list has only without it comes back with its room: at once with the press the columns would move twice. */
const leaving = ref(false)
watch([isOpen, beside], ([open, now], [was, before]) => { leaving.value = was && !open && now === true && before === true }, { flush: 'sync' })
const stands = computed(() => beside.value === true && (isOpen.value || leaving.value))

/** The last key in the list was one that leads from row to row. */
let walking = false
const onListKey = (event: KeyboardEvent): void => void (walking = event.key !== 'Enter')
/** Beside the list a press or an arrow leaves the focus in it, so that the arrows lead on. Who opened it with Enter wants to go in. */
watch(isOpen, async (open) => {
  if (!open) return
  turn.value = undefined
  const from = document.activeElement
  // What holds the list has it after a step in the history: then nobody opened anything, see `arrive`.
  if (!beside.value || (walking && isOnRow()) || from?.matches(':focus-visible') !== true || from.contains(box.value)) return
  await nextTick()
  heading.value?.focus({ preventScroll: true })
}, { flush: 'post' })
function close(): void {
  if (props.syncQuery && goBack()) return
  go(null)
}
const rowOf = (id: TableKey | null | undefined): Element | null | undefined => box.value?.querySelector(`.ui-detail-drawer__list [data-key="${CSS.escape(String(id))}"]`)
/** To the row that is open, or was last: not to the one it began with. */
function focusRow(): void {
  if (steps.value?.focus) return steps.value.focus()
  const line = rowOf(shown.value?.id)
  if (line) stopOf(line)?.focus()
}
// An address may open one whose row stands under the edge of the screen. Who pressed a row sees it.
watch(() => isOpen.value && beside.value === true && steps.value?.at !== undefined, async (listed) => {
  if (!listed || document.activeElement?.closest('.ui-detail-drawer__list')) return
  await nextTick()
  rowOf(props.modelValue)?.scrollIntoView?.({ block: 'nearest' })
}, { flush: 'post' })
function closed(held: boolean | undefined): void {
  if (held !== false) focusRow()
  emit('close')
}
// Told once it stands there with its name, not while the keys run through the list.
const said = ref('')
let untold = false
let telling: ReturnType<typeof setTimeout> | undefined
const trouble = computed(() => (refused.value === 'not-found' ? props.gone ?? t('ui.notFound') : refused.value === 'no-access' ? t('ui.forbidden') : undefined))
watch(() => [shown.value?.id, name.value, whereabouts.value, refused.value] as const, ([id, , , now], before) => {
  clearTimeout(telling)
  untold = isOpen.value && (untold || (before !== undefined && (id !== before[0] || (now !== undefined && now !== before[3]))))
  if (untold && (name.value || refused.value)) telling = setTimeout(() => {
    untold = false
    said.value = [name.value, trouble.value ?? whereabouts.value].filter(Boolean).join(', ')
  }, 400)
})
onBeforeUnmount(() => clearTimeout(telling))

useShortcuts(() => t('ui.details'), () => (!isOpen.value || props.inline ? [] : [
  { keys: 'j', label: t('ui.recordAfter'), run: () => step('next'), when: steps.value?.next !== undefined, repeat: true },
  { keys: 'k', label: t('ui.recordBefore'), run: () => step('previous'), when: steps.value?.previous !== undefined, repeat: true },
  ...(beside.value ? [{ keys: 'escape' as const, label: t('ui.close'), run: close }] : []),
]), { within: tools })

let goBack = (): boolean => false
if (props.syncQuery) {
  const { query, write } = useAddress()
  const router = useRouter()
  const asked = computed(() => textIn(query.value, 'item') ?? null)
  watch(asked, (id) => {
    if (id !== (props.modelValue === null ? null : String(props.modelValue))) go(id)
  }, { immediate: true })
  // On the way back from the page of a record one goes on at its row, unless the focus is somewhere already.
  if (asked.value !== null) {
    const arrive = watch(() => beside.value === true && steps.value?.at !== undefined, (there) => {
      if (!there) return
      arrive.stop()
      if (document.activeElement?.contains(box.value)) focusRow()
    }, { flush: 'post' })
  }
  watch(() => props.modelValue, (id, before) => write({ item: id === null ? undefined : String(id) }, id !== null && before === null ? 'push' : 'replace'))
  // What was opened here is closed with the way back, so that Back does not open it again.
  goBack = () => {
    // As the browser has them: the application around the page may keep settings of its own in the address.
    const { back, current } = (window.history.state ?? {}) as { back?: unknown; current?: unknown }
    if (typeof back !== 'string' || typeof current !== 'string') return false
    const { path, query: { item: _, ...rest } } = router.resolve(current)
    if (router.resolve({ path, query: rest }).fullPath !== router.resolve(back).fullPath) return false
    router.back()
    return true
  }
}
</script>

<template>
  <div ref="box" class="ui-detail-drawer" :data-list="$slots.list ? '' : undefined" @click.capture="early" :style="beside ? { '--_share': `${share}px` } : undefined">
    <div v-if="$slots.list" class="ui-detail-drawer__list" @keydown.capture="onListKey"><slot name="list" :beside="beside === true" :stands="stands" /></div>
    <component :is="beside ? DetailBeside : Sheet" v-if="beside !== undefined" class="ui-detail-drawer__panel" :model-value="isOpen" :title="name || t('ui.details')" v-bind="beside ? { onGone: () => (leaving = false) } : { inline, persistent: inline }"
      @update:model-value="(open: boolean) => open || close()" @close="closed">
      <template #header>
        <div ref="tools" class="ui-detail-drawer__tools" @keydown="onArrow">
          <template v-if="steps && (steps.at !== undefined || steps.previous || steps.next)">
            <Button variant="ghost" :label="t('ui.recordBefore')" keys="k" :disabled="!steps.previous" :loading="slow && steps.coming === 'previous'" @click="step('previous', $event)"><template #icon><Icon name="chevron-up" /></template></Button>
            <Button variant="ghost" :label="t('ui.recordAfter')" keys="j" :disabled="!steps.next" :loading="slow && steps.coming === 'next'" @click="step('next', $event)"><template #icon><Icon name="chevron-down" /></template></Button>
          </template>
          <p class="ui-detail-drawer__line"><Transition name="ui-swap"><strong v-if="away && name" aria-hidden="true">{{ name }}</strong><bdi v-else>{{ whereabouts }}</bdi></Transition></p>
          <Button v-if="link" variant="ghost" :label="t('ui.openAsPage')" :to="link"><template #icon><Icon name="maximize" /></template></Button>
        </div>
      </template>
      <template #default>
        <p class="ui-visually-hidden" role="status">{{ said }}</p>
        <div v-if="steps?.again" class="ui-detail-drawer__missed" role="alert"><Icon name="circle-exclamation-point" size="sm" /><span>{{ t('ui.stepFailed') }}</span><Button size="sm" @click="steps.again()">{{ t('ui.retry') }}</Button></div>
        <div class="ui-detail-drawer__way" :style="least > 0 ? { minHeight: `${least}px` } : undefined"><div v-if="shown" :key="shown.id" ref="record" class="ui-detail-drawer__record ui-turn" :data-turn="turn" @focusout="nextTick(measure)">
          <header v-if="name || !refused" class="ui-detail-drawer__head">
            <!-- It is there before the name is: opened by a link, the focus would go to a button beside it. -->
            <h2 ref="heading" class="ui-detail-drawer__name" tabindex="-1" :autofocus="(!beside && !inline) || undefined" @keydown="onArrow"><template v-if="name">{{ name }}</template><Skeleton v-else width="12ch" /></h2>
            <span v-if="$slots.status && item !== undefined && !refused" class="ui-detail-drawer__status"><slot name="status" :item="item" /></span>
          </header>
          <EmptyState v-if="refused" :kind="refused" :title="refused === 'not-found' ? gone : undefined" :description="refused === 'failed' ? errorText(error, t) : undefined">
            <template v-if="refused === 'failed'" #action><Button @click="retry">{{ t('ui.retry') }}</Button></template>
          </EmptyState>
          <template v-else-if="item !== undefined">
            <div v-if="figures.length > 0" class="ui-detail-drawer__figures">
              <div v-for="figure in figures" :key="figure.label" class="ui-detail-drawer__figure"><Figure size="sm" still v-bind="figure" /></div>
            </div>
            <slot :item="item" />
          </template>
          <Skeleton v-else :lines="6" />
        </div></div>
      </template>
      <template v-if="hasActions()" #actions><slot name="actions" :item="item!" /></template>
    </component>
  </div>
</template>

<style scoped>
.ui-detail-drawer:not([data-list]) { display: contents; }
.ui-detail-drawer[data-list] { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; column-gap: var(--ui-space-6); min-width: 0; }
/* The list has its new width at once: what moves is the record alone. */
.ui-detail-drawer[data-list]:has(> .ui-detail-beside) { grid-template-columns: minmax(0, 1fr) var(--_share); }
.ui-detail-drawer__list { min-width: 0; }
/* A page as high as the screen (`fill`) does not scroll: both are as high as what it leaves, and each scrolls in itself. */
:global(.ui-page[data-width="fill"] .ui-detail-drawer[data-list]) { grid-template-rows: minmax(0, 1fr); align-items: stretch; height: 100%; min-height: 0; }
:global(.ui-page[data-width="fill"] .ui-detail-drawer__list) { min-height: 0; }
:global(.ui-page[data-width="fill"] .ui-detail-beside) { position: static; align-self: start; max-height: 100%; }

.ui-detail-drawer__tools { display: flex; align-items: center; min-width: 0; }
/* The signs stand on the edge of the text, not the boxes around them. */
.ui-detail-drawer__tools > .ui-button:first-child { margin-inline-start: calc((var(--ui-icon-md) - var(--ui-control-h)) / 2); }
.ui-detail-drawer__line { flex: 1; min-width: 0; display: grid; align-items: center; margin: 0; padding-inline: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; }
.ui-detail-drawer__line > * { grid-area: 1 / 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-detail-drawer__line > strong { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }

/* Over the list the reason would lie behind the sheet. */
.ui-detail-drawer__missed { display: flex; align-items: center; gap: var(--ui-space-2); margin-block-end: var(--ui-space-4); color: var(--ui-danger); font-size: var(--ui-text-sm); }
.ui-detail-drawer__missed > span { flex: 1; min-width: 0; color: var(--ui-ink); }
/* A record that comes from its side is cut at the edge of the panel, not at that of the text. */
.ui-detail-drawer__way { margin-inline: calc(-1 * var(--ui-card-p)); padding-inline: var(--ui-card-p); overflow-x: clip; }
.ui-detail-drawer__record { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5); }
/* A Table of the record has the panel for its frame: its text begins where the title begins, and the ground of its
   rows may reach past it, as in a Card. */
.ui-detail-drawer__record { --ui-table-frame: 0px; --ui-table-radius: 0px; --ui-table-head: var(--ui-table-head-card); --ui-table-inset: var(--ui-table-bleed); --ui-table-out: var(--ui-table-bleed); }
.ui-detail-drawer__head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-3); }
.ui-detail-drawer__name { min-width: 0; margin: 0; font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); overflow-wrap: anywhere; text-wrap: balance; border-radius: var(--ui-radius-sm); }
.ui-detail-drawer__status { display: inline-flex; }
.ui-detail-drawer__figures { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: var(--ui-space-3) var(--ui-space-5); }
.ui-detail-drawer__figure { container-type: inline-size; min-width: 0; }
</style>
