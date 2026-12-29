<script setup lang="ts">
// Diff: what changed between two versions of a text. Side by side where there is room, in one text
// where there is not; the changes as a list to walk through; paragraphs (contracts, instructions) or
// lines (code, settings). Which parts belong together is diff.ts, a row DiffLine.vue.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Icon from '../../Icon/Icon.vue'
import SegmentedControl from '../../SegmentedControl/SegmentedControl.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { useShortcuts } from '../../shortcuts'
import { blocksOf, changesOf, kindKeys, partsOf, rowsOf, type DiffBlock, type DiffChange, type DiffRow } from './diff'
import DiffLine from './DiffLine.vue'
import DiffList from './DiffList.vue'
import DiffSteps from './DiffSteps.vue'

const props = withDefaults(defineProps<{
  /** The older version: a plain text or its parts; `null` when it has no text, a scan. */
  before: string | readonly DiffBlock[] | null
  after: string | readonly DiffBlock[] | null
  /** `text`: paragraphs. `lines`: code, settings, a letter line by line, with numbers. */
  kind?: 'text' | 'lines' | undefined
  /** What is compared: a file, a document. */
  title?: string | undefined
  /** Over the two sides: "Version 3, 10.12.2026". */
  beforeLabel?: string | undefined
  afterLabel?: string | undefined
  /** How many unchanged rows stay beside a change; the rest folds away. 3 for lines, all for a text. */
  context?: number | undefined
  /** The list of changes; without it, it stands there when there is room and more than one change. */
  list?: boolean | undefined
  /** The keys work on the whole page, not only inside: for a page that is about this comparison. */
  pageKeys?: boolean | undefined
  /** The way from change to change and the choice between two sides and one text. Off where several files stand under each other. */
  tools?: boolean | undefined
  /** Every row offers a comment, under a finger those that changed; the page puts what was said into `under`. */
  commentable?: boolean | undefined
  loading?: boolean | undefined
  /** Why it did not load. */
  error?: string | undefined
  /** Two printed pages: each version lies on a sheet of its own, white in both themes, in the typeface of `--ui-font-diff`. */
  paper?: boolean | undefined
}>(), { kind: 'text', list: undefined, tools: true })

/** Side by side or one text; what the person chose. A narrow place always shows one text. */
const layout = defineModel<'split' | 'unified'>('layout', { default: 'split' })
/** The ids of the changes that were looked at. */
const seen = defineModel<readonly string[]>('seen', { default: () => [] })
/** The part that is looked at, by the `id` of its DiffBlock: for the address of the page, and for a link that leads to one. */
const part = defineModel<string | undefined>('part')
const emit = defineEmits<{ comment: [row: DiffRow]; retry: [] }>()
defineSlots<{
  /** Under a row: what was said about it. */
  under?: (scope: { row: DiffRow }) => unknown
  /** In the head, after the title: the state, a Menu. */
  actions?: () => unknown
  /** Over a side, in place of its label: a ValuePicker for another version. It stays when nothing changed. `narrow`: both share one line. */
  beforeLabel?: (scope: { narrow: boolean }) => unknown
  afterLabel?: (scope: { narrow: boolean }) => unknown
  /** In place of the sentence when both say the same: "The file differs: 212 KB, 318 KB". */
  same?: () => unknown
}>()

const { t } = useI18n()
const root = useTemplateRef<HTMLElement>('root')
const width = ref(Infinity)
/** Px of its own box from which two columns can be read, and from which a list has room beside them, or beside one text. */
const columns = 640
const beside = { two: 960, one: 864 }
/** So long somebody has to stay before a change was looked at, in ms: who only passes it has not seen it. */
const glance = 600

const lines = computed(() => props.kind === 'lines')
const ends = (text: string | readonly DiffBlock[]): boolean => typeof text !== 'string' || text === '' || /[\r\n]$/.test(text)
const rows = computed(() => {
  const { before, after } = props
  if (before === null || after === null) return []
  // Only one of the two ends with a line break: that is a difference, and "the same text" would not be true.
  const last = ends(before) !== ends(after)
  return rowsOf(blocksOf(before, lines.value, last), blocksOf(after, lines.value, last))
})
const changes = computed(() => changesOf(rows.value, row => (lines.value ? t('ui.diffLine', { n: row.afterLine ?? row.beforeLine }) : shorten((row.after ?? row.before)!.text))))
const parts = computed(() => partsOf(rows.value, changes.value, props.context ?? (lines.value ? 3 : Infinity)))
const counts = computed(() => ({ added: rows.value.filter(row => row.afterLine !== undefined && row.kind !== 'same').length, removed: rows.value.filter(row => row.beforeLine !== undefined && row.kind !== 'same').length }))
const state = computed(() => (props.loading ? 'loading' : props.error ? 'error' : props.before === null || props.after === null ? 'none' : changes.value.length === 0 ? 'same' : 'ready'))

const split = computed(() => layout.value === 'split' && width.value >= columns)
/** While it loads the list has its place already, or the text would jump aside for it. */
const listed = computed(() => !['error', 'none', 'same'].includes(state.value) && (props.list ?? (!lines.value && (state.value === 'loading' || changes.value.length > 1))) && width.value >= (split.value ? beside.two : beside.one))
const narrow = computed(() => width.value < columns)
/** A long text without the list beside it: the way to the next change stays at the lower edge, under the thumb. */
const barred = computed(() => props.tools && state.value === 'ready' && (narrow.value || (!lines.value && !listed.value)))

const shorten = (text: string): string => (text.length > 48 ? `${text.slice(0, 46).trimEnd()}…` : text)

/** The folds that were opened, by the first row in them. */
const opened = ref<ReadonlySet<number>>(new Set())
function fold(index: number): void {
  const now = new Set(opened.value)
  if (!now.delete(index)) now.add(index)
  opened.value = now
}
const at = ref<number>()
let looking: ReturnType<typeof setTimeout> | undefined
const partsOfChange = (change: DiffChange | undefined): (string | undefined)[] => change?.rows.map((row) => (row.after ?? row.before)!.id) ?? []
/** The text changed under it: another file, a new version. */
watch(changes, (now, old) => {
  if (now.map(({ id }) => id).join() === old.map(({ id }) => id).join()) return
  if (at.value !== undefined && partsOfChange(old[at.value]).includes(part.value)) part.value = undefined
  at.value = undefined
  opened.value = new Set()
})
watch([part, changes, state], () => {
  if (part.value === undefined || partsOfChange(changes.value[at.value ?? -1]).includes(part.value)) return
  const index = changes.value.findIndex((change) => partsOfChange(change).includes(part.value))
  if (index >= 0) show(index)
}, { flush: 'post', immediate: true })

/** All of it can be read where it is: on the screen, and under no bar that stays there. */
function inSight(element: HTMLElement): boolean {
  const { left, right, top, bottom } = element.getBoundingClientRect()
  return [top + 1, bottom - 1].every((y) => element.contains(document.elementFromPoint?.((left + right) / 2, y) ?? null))
}
/** Some of the change that is looked at can be read where the page stands now: for a page that quotes it. */
function readable(): boolean {
  const element = at.value === undefined ? null : root.value?.querySelector(`[data-change="${at.value}"]`)
  if (!element || typeof document.elementFromPoint !== 'function') return Boolean(element)
  const { left, right, top, bottom } = element.getBoundingClientRect()
  const [from, to] = [Math.max(0, top), Math.min(window.innerHeight, bottom)]
  return [.02, .25, .5, .75, .98].some((share) => element.contains(document.elementFromPoint((left + right) / 2, from + (to - from) * share)))
}
/** It counts once it stands before the eyes: who has scrolled past it, or has the page behind another one, has not looked at it yet. */
function look({ id }: Pick<DiffChange, 'id'>): void {
  clearTimeout(looking)
  if (seen.value.includes(id)) return
  looking = setTimeout(() => {
    if (current()?.id !== id || seen.value.includes(id)) return
    if (document.hidden || !readable()) return look({ id })
    seen.value = [...seen.value, id]
  }, glance)
}
/** Without an index the one that is looked at once more, else the first that nobody has looked at. */
function show(index = at.value ?? Math.max(0, changes.value.findIndex(({ id }) => !seen.value.includes(id)))): void {
  const change = changes.value[index]
  // While it loads or has failed there is nothing to look at, whatever texts are still there.
  if (!change || state.value !== 'ready') return
  at.value = index
  part.value = partsOfChange(change)[0]
  look(change)
  void nextTick(() => {
    const element = root.value?.querySelector<HTMLElement>(`[data-change="${index}"]`)
    if (!element) return
    // N and P pressed in the list: its focus goes along, or the arrows would begin at another change.
    const list = root.value!.querySelector('.ui-diff-list')
    const entry = list?.querySelectorAll('button')[index]
    if (list && entry) {
      if (list.contains(document.activeElement)) entry.focus({ preventScroll: true })
      // A long list scrolls by itself, and never the page with it.
      const [around, own] = [list.getBoundingClientRect(), entry.getBoundingClientRect()]
      list.scrollTop += Math.min(0, own.top - around.top) + Math.max(0, own.bottom - around.bottom)
    }
    if (inSight(element)) return
    const calm = getComputedStyle(element).getPropertyValue('--ui-motion').trim() === '0'
    // To the middle: what stands before and after it belongs to it, and at an edge a hint or a toast lies over it.
    element.scrollIntoView({ block: element.offsetHeight > window.innerHeight / 2 ? 'start' : 'center', behavior: calm ? 'auto' : 'smooth' })
  })
}
/** The page opens its field under the row and goes there: all of it comes into sight, its Buttons too, and clear of the bar at the lower edge. */
function comment(row: DiffRow): void {
  emit('comment', row)
  void nextTick(() => document.activeElement?.closest('.ui-diff__rows > :not(.ui-diff-line, .ui-diff__change), .ui-diff__change > :not(.ui-diff-line)')?.scrollIntoView?.({ block: 'nearest' }))
}
/** Around the ends: after the last one comes the first. */
function step(by: 1 | -1): void {
  const { length } = changes.value
  if (length > 0) show(at.value === undefined ? (by === 1 ? 0 : length - 1) : (at.value + by + length) % length)
}

useShortcuts(() => t('ui.diffSteps'), () => [
  { keys: 'n', label: t('ui.diffNext'), run: () => step(1), when: state.value === 'ready' },
  { keys: 'p', label: t('ui.diffPrevious'), run: () => step(-1), when: state.value === 'ready' },
  { keys: '1', label: t('ui.diffSplit'), run: () => (layout.value = 'split'), when: !narrow.value && state.value === 'ready' },
  { keys: '2', label: t('ui.diffUnified'), run: () => (layout.value = 'unified'), when: !narrow.value && state.value === 'ready' },
], { scope: () => (props.pageKeys ? document.documentElement : root.value) })

/** The change that is looked at: `quoteOf` makes a quote of it. */
const current = (): DiffChange | undefined => (at.value === undefined || state.value !== 'ready' ? undefined : changes.value[at.value])
/** Those nobody was taken to yet: for a page that asks before a yes. */
const unseen = (): DiffChange[] => changes.value.filter(({ id }) => !seen.value.includes(id))

/** How many were looked at, with the one that is on the screen. Who goes from one to the next reads it in the place already. */
const looked = computed(() => changes.value.filter(({ id }, index) => index === at.value || seen.value.includes(id)).length)

const said = computed(() => {
  const change = current()
  return change ? `${t('ui.positionOf', { n: at.value! + 1, total: changes.value.length })}: ${change.title}, ${t(kindKeys[change.kind])}` : ''
})

let observer: ResizeObserver | undefined
onMounted(() => {
  const measure = (): void => { if (root.value?.clientWidth) width.value = root.value.clientWidth }
  observer = new ResizeObserver(measure)
  observer.observe(root.value!)
  measure()
})
onBeforeUnmount(() => { observer?.disconnect(); clearTimeout(looking) })
defineExpose({ show, step, current, readable, unseen })
</script>

<template>
  <section ref="root" class="ui-diff" :data-kind="kind" :data-paper="paper || undefined" :aria-label="title ?? t('ui.diffSteps')" :aria-busy="loading || undefined" tabindex="-1">
    <header v-if="title || $slots.actions || (state === 'ready' && (lines || !narrow))" class="ui-diff__head" :data-alone="(!title && !$slots.actions && !lines) || undefined">
      <h3 v-if="title" class="ui-diff__title">{{ title }}</h3>
      <p v-if="state === 'ready' && lines" class="ui-diff__counts"><span class="ui-diff__added" :aria-label="t('ui.diffLinesAdded', { n: counts.added }, counts.added)">+{{ counts.added }}</span> <span class="ui-diff__removed" :aria-label="t('ui.diffLinesRemoved', { n: counts.removed }, counts.removed)">−{{ counts.removed }}</span></p>
      <slot name="actions" />
      <div v-if="state === 'ready' && !narrow && tools" class="ui-diff__tools">
        <DiffSteps v-if="!listed && !barred" :changes="changes" :at="at" @step="step" />
        <SegmentedControl v-model="layout" :label="t('ui.diffLayout')" :options="[{ value: 'split', label: t('ui.diffSplit') }, { value: 'unified', label: t('ui.diffUnified') }]" />
      </div>
    </header>

    <div class="ui-diff__body" :data-listed="listed || undefined">
      <div class="ui-diff__text" :data-split="split || undefined" :data-narrow="narrow || undefined">
        <div v-if="state === 'ready' || (state !== 'error' && $slots.beforeLabel)" class="ui-diff__labels" :data-split="split || undefined" :data-sticks="(paper && split) || undefined">
          <span><slot name="beforeLabel" :narrow="narrow">{{ beforeLabel ?? t('ui.diffBefore') }}</slot></span><Icon v-if="!split" name="arrow-right" size="sm" class="ui-diff__to" /><span><slot name="afterLabel" :narrow="narrow">{{ afterLabel ?? t('ui.diffAfter') }}</slot></span>
        </div>
        <div v-if="state === 'loading'" class="ui-diff__rows ui-diff__waiting"><Skeleton v-for="side in split ? 2 : 1" :key="side" :lines="7" /></div>
        <EmptyState v-else-if="state === 'error'" kind="failed" :title="t('ui.diffFailed')" :description="error"><template #action><Button @click="emit('retry')">{{ t('ui.retry') }}</Button></template></EmptyState>
        <EmptyState v-else-if="state === 'none'" kind="all-clear" :title="t('ui.diffNoText')" :description="t('ui.diffNoTextHint')" />
        <EmptyState v-else-if="state === 'same'" kind="all-clear" :title="t('ui.diffSame')" :description="t('ui.diffSameHint')"><slot name="same">{{ t('ui.diffSameHint') }}</slot></EmptyState>
        <div v-else class="ui-diff__rows">
          <template v-for="(part, index) in parts" :key="index">
            <div v-if="part.kind === 'change'" class="ui-diff__change" role="group" :aria-label="part.change.title" :data-change="part.at" :data-current="part.at === at || undefined">
              <template v-for="(row, place) in part.change.rows" :key="row.index">
                <DiffLine :row="row" :quiet="place > 0 && row.kind !== 'changed' && part.change.rows[place - 1]!.kind === row.kind" :split="split" :lines="lines" :narrow="narrow" :commentable="commentable === true" @comment="comment(row)" /><slot name="under" :row="row" />
              </template>
            </div>
            <template v-else>
              <template v-for="row in part.rows" :key="row.index"><DiffLine :row="row" :split="split" :lines="lines" :narrow="narrow" :commentable="commentable === true" @comment="comment(row)" /><slot name="under" :row="row" /></template>
              <template v-if="part.folded.length > 0">
                <button type="button" class="ui-diff__fold" :aria-expanded="opened.has(part.folded[0]!.index)" @click="fold(part.folded[0]!.index)">{{ opened.has(part.folded[0]!.index) ? t('ui.diffHideSame') : t(lines ? 'ui.diffFoldLines' : 'ui.diffFold', { n: part.folded.length }, part.folded.length) }}</button>
                <template v-for="row in opened.has(part.folded[0]!.index) ? part.folded : []" :key="row.index"><DiffLine :row="row" :split="split" :lines="lines" :narrow="narrow" :commentable="commentable === true" @comment="comment(row)" /><slot name="under" :row="row" /></template>
                <template v-for="row in part.tail" :key="row.index"><DiffLine :row="row" :split="split" :lines="lines" :narrow="narrow" :commentable="commentable === true" @comment="comment(row)" /><slot name="under" :row="row" /></template>
              </template>
            </template>
          </template>
        </div>
      </div>
      <div v-if="barred" class="ui-diff__bar"><DiffSteps :changes="changes" :at="at" named @step="step" /></div>
      <aside v-if="listed" class="ui-diff__list" :aria-label="t('ui.diffSteps')">
        <Skeleton v-if="state === 'loading'" :lines="5" />
        <DiffList v-else :changes="changes" :at="at" :seen="seen" @show="show" />
        <footer v-if="state === 'ready'" class="ui-diff__foot"><DiffSteps :changes="changes" :at="at" @step="step" /><span v-if="looked !== (at ?? -1) + 1" class="ui-diff__seen">{{ t('ui.diffSeen', { n: looked, total: changes.length }) }}</span></footer>
      </aside>
    </div>
    <p class="ui-visually-hidden" role="status">{{ said }}</p>
  </section>
</template>

<style scoped src="./diff.css"></style>
