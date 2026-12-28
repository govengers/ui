<script setup lang="ts">
// One line in full: what it settles, why that is proposed, the entry it becomes, and what can be done
// with it. The same in the pane beside the list and in the sheet of a tablet or a phone.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import { inFiledMonth, useBankActs } from '../../acts/bank'
import { hasAccount } from '../../commands/bank'
import EntryTable from '../../parts/EntryTable.vue'
import { useWords } from '../../parts/words'
import { postLine, postReceipt } from '../../rules/posting'
import type { Line } from '../../rules/types'
import { books } from '../../state/books'
import { isWaiting, notesOn, settles } from '../../state/derived'
import { reasonOf } from '../../state/reason'
import AccountForm from './AccountForm.vue'
import AskForm from './AskForm.vue'
import FindMatch from './FindMatch.vue'
import SettlementTable from './SettlementTable.vue'

const props = defineProps<{
  line: Line
  /** Confirm is the main action here: the bulk action of the page is done, or covered by the sheet. */
  leads: boolean
  /** The sheet around it says the name already. */
  titled?: boolean
}>()
const mode = defineModel<'match' | 'find' | 'ask' | 'rule' | 'account'>('mode', { default: 'match' })
const emit = defineEmits<{ confirm: [] }>()
const { t } = useI18n()
const { money, date, time, month, person, said, say } = useWords()
const { setProposalAside, unplaceLine, withdrawQuestion } = useBankActs()

const notes = computed(() => notesOn('lines', props.line.id))
const waiting = computed(() => isWaiting(props.line))
const fits = computed(() => settles(props.line))
const filed = computed(() => inFiledMonth(props.line))
/** What was posted, or what Confirm would post: the same rules make both. */
const postings = computed(() => {
  const { line } = props
  if (line.match === undefined) return []
  if (line.match.kind === 'receipt') return (books.entries[`e-${line.match.id}`] ?? postReceipt(books.receipts[line.match.id]!)).postings
  return (books.entries[`e-${line.id}`] ?? postLine(line, line.match)).postings
})
const body = ref<HTMLElement | null>(null)
/** The main button, or in a form the first thing to choose. */
defineExpose({ focus: () => (body.value?.querySelector<HTMLElement>('[data-first]') ?? body.value?.querySelector<HTMLElement>('button, input'))?.focus() })
</script>

<template>
  <article ref="body" class="detail" :aria-label="line.party">
    <header class="head">
      <h2 v-if="!titled" class="party">{{ line.party }}</h2>
      <p class="amount ui-display">{{ money(line.amount) }}</p>
      <p class="meta">{{ date(line.date) }}, <span lang="de">{{ line.text }}</span></p>
    </header>

    <FindMatch v-if="mode === 'find'" :line="line" @done="mode = 'match'" @back="mode = 'match'" />
    <AskForm v-else-if="mode === 'ask'" :line="line" @done="mode = 'match'" @back="mode = 'match'" />
    <AccountForm v-else-if="mode === 'rule' || mode === 'account'" :key="mode" :line="line" :rule="mode === 'rule'" @done="mode = 'match'" @back="mode = 'match'" />

    <template v-else>
      <SettlementTable v-if="line.match?.kind === 'items'" :line="line" :match="line.match" />
      <ul v-if="notes.length > 0" class="notes">
        <li v-for="note in notes" :key="note.id"><p class="by">{{ t('accounting.bank.asking.said', { person: person(note.from), time: time(note.at) }) }}</p><p>{{ said(note) }}</p></li>
      </ul>
      <p v-else class="reason">{{ say('accounting.bank.reason', reasonOf(line)) }} <button v-if="fits && !line.placed && line.how !== 'hand'" type="button" class="link" data-action="setProposalAside" @click="setProposalAside(line)">{{ t('accounting.bank.notThis') }}</button></p>
      <EntryTable v-if="postings.length > 0 && !waiting" :postings="postings" :title="t('accounting.bank.entry.title')" />

      <p v-if="filed && line.placed" class="closed"><Icon name="lock" size="sm" />{{ t('accounting.filed', { month: month(line.date.slice(0, 7)) }) }}</p>
      <div v-else class="buttons">
        <template v-if="line.placed">
          <Button data-action="unplaceLine" data-first @click="unplaceLine(line)">{{ t('accounting.bank.undo') }}</Button>
          <Button v-if="hasAccount(line)" variant="ghost" @click="mode = 'account'">{{ t('accounting.bank.changeAccount') }}</Button>
          <Button v-if="line.how === 'hand' && hasAccount(line)" variant="ghost" @click="mode = 'rule'">{{ t('accounting.bank.always') }}</Button>
        </template>
        <Button v-else-if="waiting" data-action="withdrawQuestion" data-first @click="withdrawQuestion(line)">{{ t('accounting.bank.asking.withdraw') }}</Button>
        <template v-else>
          <Button v-if="fits" :variant="leads ? 'primary' : 'secondary'" data-action="placeLine" data-first @click="emit('confirm')">{{ t('accounting.bank.confirm') }}</Button>
          <Button :variant="fits ? 'ghost' : leads ? 'primary' : 'secondary'" :data-first="fits ? undefined : ''" data-action="findMatch" @click="mode = 'find'">{{ t(fits ? 'accounting.bank.elsewhere' : 'accounting.bank.choose') }}</Button>
          <Button variant="ghost" @click="mode = 'ask'">{{ t('accounting.bank.ask') }}</Button>
        </template>
      </div>
    </template>
  </article>
</template>

<style scoped>
.detail { display: grid; gap: var(--ui-space-5); align-content: start; }
.head { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--ui-space-4); align-items: baseline; }
.head > * { margin: 0; }
.party { font-size: var(--ui-text-lg); text-wrap: balance; }
.amount { font-size: var(--ui-text-xl); white-space: nowrap; }
.meta:nth-child(3) { grid-column: 1 / -1; }
.meta:nth-child(2) { order: -1; }
.meta { color: var(--ui-muted); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.reason { margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.closed { margin: 0; display: flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.link { all: unset; cursor: pointer; color: var(--ui-accent); text-decoration: underline; }
.link:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.notes { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ui-space-3); }
.notes p { margin: 0; }
.notes .by { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
