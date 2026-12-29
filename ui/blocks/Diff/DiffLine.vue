<script setup lang="ts">
// One row of a comparison: both versions beside each other, or both in one text. A paragraph marks its
// words, one that came or went as a whole its ground, so that it can still be read; a line of code has the
// ground, its number and a + or - in front.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import type { DiffRow, Segment } from './diff'
import DiffWords from './DiffWords.vue'

const props = defineProps<{
  row: DiffRow
  split: boolean
  lines: boolean
  commentable: boolean
  /** Room for one number only. */
  narrow?: boolean | undefined
  /** The row before it is missing on the same side: that is said once. */
  quiet?: boolean | undefined
}>()
const emit = defineEmits<{ comment: [] }>()
const { t } = useI18n()

type Side = 'before' | 'after' | 'both'
interface Cell { side: Side; words: readonly Segment[] | null; mark: 'removed' | 'added' | undefined; number?: number | undefined; other?: number | undefined; heading?: boolean | undefined
  /** All of it came or went. */
  whole?: boolean | undefined
}

const without = (kind: Segment['kind']): readonly Segment[] => props.row.words?.filter((word) => word.kind !== kind) ?? []
const plain = (text: string): readonly Segment[] => [{ kind: 'same', text }]

const cells = computed((): Cell[] => {
  const { row, split, lines } = props
  const [old, now] = [row.before, row.after]
  const same = row.kind === 'same'
  const whole = !lines && (row.kind === 'removed' || row.kind === 'added')
  const before: Cell = { side: 'before', words: old ? (row.words ? without('added') : plain(old.text)) : null, mark: same || !old ? undefined : 'removed', number: row.beforeLine, heading: old?.heading, whole }
  const after: Cell = { side: 'after', words: now ? (row.words ? without('removed') : plain(now.text)) : null, mark: same || !now ? undefined : 'added', number: row.afterLine, heading: now?.heading, whole }
  if (split) return [before, after]
  if (same) return [{ ...after, side: 'both', other: row.beforeLine }]
  if (lines) return [before, after].filter((cell) => cell.words !== null)
  if (whole) return [old ? before : after]
  return [{ side: 'both', mark: undefined, words: row.words ?? null, heading: now?.heading }]
})
const kindOf = (cell: Cell): string => t(cell.mark === 'removed' ? 'ui.diffRemoved' : 'ui.diffAdded')
/** The old line 2 and the new one are two buttons, and two names. */
const where = computed(() => (props.lines ? t(props.row.kind === 'removed' ? 'ui.diffCommentOld' : 'ui.diffCommentLine', { n: props.row.afterLine ?? props.row.beforeLine }) : t('ui.diffComment')))
</script>

<template>
  <div class="ui-diff-line" :data-split="split || undefined" :data-lines="lines || undefined" :data-numbers="split || narrow ? 1 : 2" :data-commentable="commentable || undefined" :data-kind="row.kind">
    <div
      v-for="cell in cells" :key="cell.side" class="ui-diff-line__cell" :data-mark="cell.mark" :data-whole="(cell.whole && cell.words !== null) || undefined" :data-none="cell.words === null || undefined"
      :aria-hidden="split && row.kind === 'same' && cell.side === 'before' ? 'true' : undefined"
    >
      <template v-if="lines">
        <span v-if="!split && !narrow" class="ui-diff-line__number" aria-hidden="true">{{ cell.side === 'after' ? '' : cell.other ?? cell.number }}</span>
        <span class="ui-diff-line__number" aria-hidden="true">{{ !split && !narrow && cell.side === 'before' ? '' : cell.number }}</span>
        <span class="ui-diff-line__sign" aria-hidden="true">{{ cell.mark === 'removed' ? '−' : cell.mark === 'added' ? '+' : '' }}</span>
      </template>
      <component :is="lines ? 'code' : 'p'" v-if="cell.words" class="ui-diff-line__text" dir="auto" :data-heading="cell.heading || undefined"><span v-if="cell.mark && (lines || cell.whole)" :class="lines || split || quiet ? 'ui-visually-hidden' : 'ui-diff-line__kind'">{{ kindOf(cell) }}: </span><DiffWords :words="cell.words" /></component>
      <p v-else-if="!lines && !quiet" class="ui-diff-line__none">{{ t(cell.side === 'before' ? 'ui.diffNotYet' : 'ui.diffGone') }}</p>
    </div>
    <button v-if="commentable" type="button" class="ui-diff-line__comment" :aria-label="where" :title="where" @click="emit('comment')"><Icon name="message-square" size="sm" /></button>
  </div>
</template>

<style scoped>
.ui-diff-line { position: relative; display: grid; }
.ui-diff-line[data-split] { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: var(--_between, var(--ui-space-8)); }
.ui-diff-line__cell { min-width: 0; }

/* Text: paragraphs at a readable measure. */
.ui-diff-line:not([data-lines]) > .ui-diff-line__cell { padding-block: var(--ui-space-2); }
.ui-diff-line__text { margin: 0; max-width: var(--ui-measure); white-space: pre-wrap; overflow-wrap: anywhere; }
p.ui-diff-line__text { text-wrap: pretty; }
.ui-diff-line__text[data-heading] { font-weight: var(--ui-weight-semibold); }
.ui-diff-line:has([data-heading]):not([data-lines]) > .ui-diff-line__cell { padding-block: var(--ui-space-4) 0; }
/* A clause that came or went: one calm ground under all of it, as wide as the frame of a change, its text
   in line with the others. The line around it is seen in forced colours only. */
.ui-diff-line__cell[data-whole] { margin-inline: calc(-1 * var(--ui-space-2)); padding-inline: calc(var(--ui-space-2) - var(--ui-border-width)); border: solid transparent; border-width: 0 var(--ui-border-width); }
.ui-diff-line__cell[data-whole][data-mark="removed"] { --_kind: var(--ui-on-danger-soft); background: var(--ui-danger-soft); }
.ui-diff-line__cell[data-whole][data-mark="added"] { --_kind: var(--ui-on-success-soft); background: var(--ui-success-soft); }
.ui-diff-line:not([data-kind="removed"] + [data-kind="removed"], [data-kind="added"] + [data-kind="added"]) > [data-whole] { border-block-start-width: var(--ui-border-width); border-start-start-radius: var(--ui-radius-control); border-start-end-radius: var(--ui-radius-control); }
.ui-diff-line:not([data-kind="removed"]:has(+ [data-kind="removed"]), [data-kind="added"]:has(+ [data-kind="added"])) > [data-whole] { padding-block-end: var(--ui-space-3); border-block-end-width: var(--ui-border-width); border-end-start-radius: var(--ui-radius-control); border-end-end-radius: var(--ui-radius-control); }
.ui-diff-line:not([data-split]) > [data-whole] { max-width: calc(var(--ui-measure) + 2 * var(--ui-space-2)); }
.ui-diff-line:is([data-kind="removed"] + [data-kind="added"], [data-kind="added"] + [data-kind="removed"]) > [data-whole] { margin-block-start: var(--ui-space-2); }
.ui-diff-line__kind { color: var(--_kind); font-weight: var(--ui-weight-medium); }
.ui-diff-line__none { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }

/* Lines: numbers, a sign, the ground from edge to edge. */
.ui-diff-line[data-lines] { font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); line-height: var(--ui-space-6); }
.ui-diff-line[data-lines][data-split] { column-gap: 0; }
.ui-diff-line[data-lines] > .ui-diff-line__cell { display: grid; grid-template-columns: 3ch 1ch minmax(0, 1fr); align-items: baseline; column-gap: var(--ui-space-2); padding: 0 var(--ui-space-2); }
.ui-diff-line[data-lines][data-numbers="2"] > .ui-diff-line__cell { grid-template-columns: 3ch 3ch 1ch minmax(0, 1fr); }
.ui-diff-line[data-lines][data-split] > .ui-diff-line__cell + .ui-diff-line__cell { border-inline-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-diff-line[data-lines] > [data-mark="removed"] { background: var(--ui-danger-soft); }
.ui-diff-line[data-lines] > [data-mark="added"] { background: var(--ui-success-soft); }
.ui-diff-line[data-lines] > [data-none] { background: var(--ui-surface-2); }
.ui-diff-line__number { color: var(--ui-muted); font-size: var(--ui-text-xs); text-align: end; user-select: none; }
.ui-diff-line__sign { font-weight: var(--ui-weight-semibold); text-align: center; user-select: none; }
[data-mark] > .ui-diff-line__number { color: var(--ui-ink); }
code.ui-diff-line__text { max-width: none; min-height: 1lh; font-size: inherit; tab-size: 2; }

/* An empty line has a baseline, too. */
code.ui-diff-line__text::before { content: "\200b"; }

/* To comment: at the end of the row, over the ground of the line; in one text beside the new line, which is
   the lower one. */
.ui-diff-line__comment { position: absolute; inset-block: auto 0; inset-inline-end: 0; display: grid; place-items: center; width: var(--ui-space-8); height: 100%; max-height: var(--ui-control-h); min-height: var(--ui-space-6); padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: var(--ui-ink-2); }
.ui-diff-line__comment:focus-visible { outline-offset: -2px; }
.ui-diff-line[data-commentable] > .ui-diff-line__cell:last-of-type { padding-inline-end: var(--ui-space-8); }
@media (hover: hover) {
  .ui-diff-line__comment { opacity: 0; }
  .ui-diff-line:hover > .ui-diff-line__comment, .ui-diff-line__comment:focus-visible { opacity: 1; }
  .ui-diff-line__comment:hover { color: var(--ui-ink); background: var(--ui-surface-3); }
}
/* A finger has no hover: the button stands beside what changed, not beside every line. */
@media (pointer: coarse) {
  .ui-diff-line__comment { width: var(--ui-touch-min); max-height: none; }
  .ui-diff-line[data-lines]:not([data-split]) > .ui-diff-line__comment { align-items: end; padding-block-end: calc((var(--ui-space-6) - var(--ui-icon-sm)) / 2); }
  .ui-diff-line[data-kind="same"] > .ui-diff-line__comment { display: none; }
  .ui-diff-line[data-commentable]:not([data-kind="same"]) { min-height: var(--ui-touch-min); }
  .ui-diff-line[data-commentable]:not([data-kind="same"]) > .ui-diff-line__cell { padding-inline-end: var(--ui-touch-min); }
}
</style>
