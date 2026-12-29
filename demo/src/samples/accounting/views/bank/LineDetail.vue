<script setup lang="ts">
// One line in full: what it settles, why that is proposed, the entry it becomes, and at its foot what
// can be done with it. It stands in the main pane beside the list, and on a phone over it.
import { computed, nextTick, ref, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import PaneFoot from '../../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../../ui/Panes/PaneHead.vue'
import { useShortcuts } from '../../../../../../ui/shortcuts'
import { inFiledMonth, useBankActs } from '../../acts/bank'
import { hasAccount } from '../../commands/bank'
import EntryTable from '../../parts/EntryTable.vue'
import Talk from '../../parts/Talk.vue'
import { useWords } from '../../parts/words'
import { postLine, postReceipt } from '../../rules/posting'
import type { Line } from '../../rules/types'
import { books } from '../../state/books'
import { isWaiting, notesOn, overdrawn, settles } from '../../state/derived'
import { reasonOf } from '../../state/reason'
import AccountForm from './AccountForm.vue'
import AskForm from './AskForm.vue'
import FindMatch from './FindMatch.vue'
import SettlementTable from './SettlementTable.vue'

const props = defineProps<{
  line: Line
  /** Confirm is the main action here: the bulk action of the page is done, or out of sight. */
  leads: boolean
  /** There is a keyboard: the main button says its keys. */
  keyed: boolean
}>()
const mode = defineModel<'match' | 'find' | 'ask' | 'rule' | 'account'>('mode', { default: 'match' })
const emit = defineEmits<{ confirm: [] }>()
defineSlots<{ /** Over the amount: what holds for every line. */ notice?: () => unknown }>()
const { t } = useI18n()
const { money, date, month, say } = useWords()
const { setProposalAside, unreconcileLine, withdrawQuestion } = useBankActs()

const notes = computed(() => notesOn('lines', props.line.id))
const waiting = computed(() => isWaiting(props.line))
const fits = computed(() => settles(props.line))
/** Why the match fits no more, else why it was proposed. */
const reason = computed(() => { const over = props.line.reconciled ? undefined : overdrawn(props.line); return over ? say('accounting.refused', over) : say('accounting.bank.reason', reasonOf(props.line)) })
/** Nothing fits: the line opens with what it could belong to. */
const unknown = computed(() => props.line.match === undefined && !props.line.reconciled && !waiting.value)
/** A form stands here, with a foot of its own. */
const forms = computed(() => mode.value !== 'match' || unknown.value)
const filed = computed(() => inFiledMonth(props.line))
/** What was posted, or what Confirm would post: the same rules make both. */
const postings = computed(() => {
  const { line } = props
  if (line.match === undefined) return []
  if (line.match.kind === 'receipt') return (books.entries[`e-${line.match.id}`] ?? postReceipt(books.receipts[line.match.id]!)).postings
  return (books.entries[`e-${line.id}`] ?? postLine(line, line.match)).postings
})
/** The foot of the pane; a form brings its own. */
const acts = computed(() => !forms.value && !(filed.value && props.line.reconciled))
useShortcuts(() => t('accounting.bank.tabs.label'), () => (acts.value && fits.value && !props.line.reconciled && !waiting.value ? [{ keys: 'mod+enter', label: t('accounting.bank.confirm'), run: () => emit('confirm') }] : []))

const head = useTemplateRef<ComponentPublicInstance>('head')
const body = ref<HTMLElement | null>(null)
/** In a form the first thing to choose, else the name: a second Enter must not confirm what nobody has seen. */
const focus = (into = false): void => (mode.value === 'match' && !into ? (head.value?.$el as HTMLElement | undefined)?.querySelector<HTMLElement>('h2') : body.value?.querySelector<HTMLElement>('form :is(input:not([type="search"]), textarea, [role="tab"][aria-selected="true"])'))?.focus({ preventScroll: true })
defineExpose({ focus })
// A form takes the place of the buttons it was opened with, and gives it back: the focus goes along. Not when another line did it, which the list was used for.
watch(mode, async (now, was) => {
  const { id } = props.line
  await nextTick()
  if (props.line.id === id && now !== was) focus()
})
</script>

<template>
  <PaneHead ref="head" :title="line.party"><template #subtitle><span lang="de">{{ line.text }}</span></template></PaneHead>
  <div ref="body" class="detail" :data-forms="forms || undefined">
    <slot name="notice" />
    <p class="amount"><span class="ui-display">{{ money(line.amount) }}</span> {{ t(line.amount < 0 ? 'accounting.bank.wentOut' : 'accounting.bank.cameIn', { date: date(line.date) }) }}</p>

    <template v-if="mode === 'find' || (mode === 'match' && unknown)">
      <Talk v-if="unknown && notes.length > 0" :notes="notes" />
      <p v-else-if="unknown" class="reason">{{ reason }}</p>
      <FindMatch :line="line" :first="unknown" :quiet="!leads && mode === 'match'" @done="mode = 'match'" @back="mode = 'match'" @ask="mode = 'ask'" />
    </template>
    <AskForm v-else-if="mode === 'ask'" :line="line" @done="mode = 'match'" @back="mode = 'match'" />
    <AccountForm v-else-if="mode === 'rule' || mode === 'account'" :key="mode" :line="line" :rule="mode === 'rule'" @done="mode = 'match'" @back="mode = 'match'" />

    <template v-else>
      <SettlementTable v-if="line.match && line.match.kind !== 'account'" :line="line" :match="line.match" />
      <Talk v-if="notes.length > 0" :notes="notes" />
      <p v-else class="reason">{{ reason }} <button v-if="fits && !line.reconciled && line.how !== 'hand'" type="button" class="link" data-action="setProposalAside" @click="setProposalAside(line)">{{ t('accounting.bank.notThis') }}</button></p>
      <EntryTable v-if="postings.length > 0 && !waiting" :postings="postings" :title="t('accounting.bank.entry.title')" :date="line.date" />
      <p v-if="filed && line.reconciled" class="closed"><Icon name="lock" size="sm" />{{ t('accounting.filed', { month: month(line.date.slice(0, 7)) }) }}</p>
    </template>
  </div>
  <PaneFoot v-if="acts" class="foot" :data-keyed="keyed || undefined">
    <template v-if="line.reconciled">
      <Button data-action="unreconcileLine" @click="unreconcileLine(line)">{{ t('accounting.bank.undo') }}</Button>
      <Button v-if="hasAccount(line)" variant="ghost" @click="mode = 'account'">{{ t('accounting.bank.changeAccount') }}</Button>
      <Button v-if="line.how === 'hand' && hasAccount(line)" variant="ghost" @click="mode = 'rule'">{{ t('accounting.bank.always') }}</Button>
    </template>
    <Button v-else-if="waiting" data-action="withdrawQuestion" @click="withdrawQuestion(line)">{{ t('accounting.bank.asking.withdraw') }}</Button>
    <template v-else>
      <Button v-if="fits" class="main" :variant="leads ? 'primary' : 'secondary'" data-action="reconcileLine" :keys="keyed ? 'mod+enter' : undefined" @click="$event.detail < 2 && emit('confirm')">{{ t('accounting.bank.confirm') }}</Button>
      <Button v-else class="main" :variant="leads ? 'primary' : 'secondary'" data-action="findMatch" @click="mode = 'find'">{{ t('accounting.bank.choose') }}</Button>
      <!-- Where all three have no room beside each other, these two go under the main one. -->
      <div class="others">
        <Button v-if="fits" variant="ghost" data-action="findMatch" @click="mode = 'find'">{{ t('accounting.bank.elsewhere') }}</Button>
        <Button variant="ghost" data-opens="askAboutLine" @click="mode = 'ask'">{{ t('accounting.bank.ask') }}</Button>
      </div>
    </template>
  </PaneFoot>
</template>

<style scoped>
/* A line of a table one can follow from the name to the figure. */
.detail { display: grid; gap: var(--ui-space-5); align-content: start; max-inline-size: 40rem; padding-block-end: var(--ui-space-6); }
/* As high as the pane: the foot of the form is that of the pane. */
.detail[data-forms] { flex: 1; display: flex; flex-direction: column; max-inline-size: none; padding-block-end: 0; }
.amount { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.amount .ui-display { margin-inline-end: var(--ui-space-2); color: var(--ui-ink); font-size: var(--ui-text-xl); white-space: nowrap; }
.reason { margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.closed { margin: 0; display: flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.link { all: unset; position: relative; cursor: pointer; color: var(--ui-link); text-decoration: underline; }
.link:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (pointer: coarse) { .link::after { content: ''; position: absolute; inset: calc((var(--ui-touch-min) - 1lh) / -2) calc(-1 * var(--ui-space-2)); } }
.foot .main { flex: 1 0 auto; }
.foot[data-keyed] .main { flex: none; }
.others { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
