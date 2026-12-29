<script setup lang="ts">
// The proof over the list: what the books say, plus what is not reconciled yet, is what the bank says.
// It holds after every press; only what moved from the middle to the left is shown for a moment.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import { useChanged } from '../../../../../../ui/changed'
import { useWords } from '../../parts/words'
import { bank } from '../../state/derived'

defineProps<{
  /** How many lines are not reconciled, and how many of them wait for an answer. */
  open: number
  waiting: number
  /** Those with a proposal nobody has to think about. */
  clear: number
  loading: boolean
}>()
const { t } = useI18n()
const { money, shortDate } = useWords()
const { before } = useChanged(() => bank.value.ledger)
/** What the last press did, also when the one before it is still shown: lines are confirmed by the second. */
const step = ref(0)
watch(() => bank.value.ledger, (now, was) => { step.value = now - was })
const moved = computed(() => (before.value === undefined ? undefined : step.value))
</script>

<template>
  <div class="proof"><div class="equation" role="group" :aria-label="t('accounting.bank.sum.label')" :aria-busy="loading || undefined">
    <p class="term">
      <span class="name">{{ t('accounting.bank.sum.ledger') }}</span>
      <span v-if="loading" class="value ui-display wait">&nbsp;<Skeleton width="7ch" /></span>
      <output v-else class="value ui-display">{{ money(bank.ledger) }}<span v-if="moved" :key="bank.ledger" class="moved" aria-hidden="true">{{ money(moved, { signed: true }) }}</span></output>
    </p>
    <span class="sign" role="img" :aria-label="t('accounting.bank.sum.plus')">+</span>
    <p class="term" :data-done="bank.agrees || undefined">
      <span class="name">{{ loading ? t('accounting.bank.sum.unknown') : open === 0 ? t('accounting.bank.sum.nothing') : waiting > 0 ? t('accounting.bank.sum.someWait', { n: open, waiting }, open) : clear > 0 && clear < open ? t('accounting.bank.sum.someClear', { n: open, look: open - clear }, open) : t('accounting.bank.sum.toReconcile', { n: open }, open) }}</span>
      <span v-if="loading" class="value ui-display wait">&nbsp;<Skeleton width="7ch" /></span>
      <span v-else class="value ui-display">{{ money(bank.open) }}</span>
    </p>
    <!-- The bank says another figure than the two make: that is said, not worked into one of them. -->
    <template v-if="!loading && bank.apart !== 0">
      <span class="sign" role="img" :aria-label="t('accounting.bank.sum.plus')">+</span>
      <p class="term apart"><span class="name">{{ t('accounting.bank.sum.apart') }}</span><span class="value ui-display">{{ money(bank.apart) }}</span></p>
    </template>
    <span class="sign" role="img" :aria-label="t('accounting.bank.sum.equals')">=</span>
    <p class="term">
      <span class="name">{{ t('accounting.bank.sum.statement', { date: shortDate(bank.asOf) }) }}</span>
      <span v-if="loading" class="value ui-display wait">&nbsp;<Skeleton width="7ch" /></span>
      <span v-else class="value ui-display sum">{{ money(bank.statement) }}</span>
    </p>
  </div></div>
</template>

<style scoped>
.proof { container: proof / inline-size; }
.equation { display: flex; align-items: last baseline; column-gap: var(--ui-space-6); }
.term { margin: 0; display: grid; gap: var(--ui-space-1); position: relative; }
.name { font-size: var(--ui-text-sm); color: var(--ui-muted); white-space: nowrap; }
.value { position: relative; font-size: var(--ui-text-2xl); line-height: var(--ui-leading-tight); white-space: nowrap; }
.sign { font-size: var(--ui-text-xl); color: var(--ui-muted); }
/* The line keeps its height, so nothing moves when the figure comes. */
.wait > :deep(*) { position: absolute; inset-block: 0; inset-inline-start: 0; }
.wait { min-width: 7ch; }
/* The total of a page in a ledger: closed with two lines. */
.sum { justify-self: start; border-block-end: calc(3 * var(--ui-border-width)) double currentColor; }
.moved { position: absolute; inset-block-start: 100%; inset-inline-end: 0; font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); color: var(--ui-ink-2); animation: moved var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes moved { from { opacity: 0; translate: var(--ui-travel-lg) 0; } }
[data-done] .value { color: var(--ui-muted); }
.apart > * { color: var(--ui-danger); }
/* On a phone it is added up the way it is on paper: one under the other, the line, the sum. Over a list that goes under it
   (`data-stays`) it has the height of one line, and in a narrow pane the figures give way instead. */
@container proof (max-width: 36rem) {
  .value { font-size: var(--ui-text-xl); }
  [data-stays] > .equation {
    column-gap: var(--ui-space-3);
    /* As wide as the figure; what is left goes to the names that are longer than theirs. */
    .term { flex: 1 0 auto; }
    .term:first-child { flex-grow: 0; }
    .name { width: 0; min-width: 100%; overflow: hidden; text-overflow: ellipsis; }
  }
  .proof:not([data-stays]) > .equation {
    display: grid;
    row-gap: var(--ui-space-2);
    .sign { display: none; }
    .term { grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--ui-space-3); align-items: baseline; }
    .name { white-space: normal; }
    .term:last-child { padding-block-start: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-ink); }
    .moved { inset-block-start: auto; inset-block-end: 100%; }
  }
}
@container proof (max-width: 26rem) { [data-stays] > .equation { column-gap: var(--ui-space-2); .value { font-size: var(--ui-text-lg); } .sign { font-size: var(--ui-text-lg); } } }
/* A sheet does not scroll: there is room for a second line, and none for a figure that is cut. */
@media print { .proof > .equation { flex-wrap: wrap; row-gap: var(--ui-space-2); .name { white-space: normal; } } }
</style>
