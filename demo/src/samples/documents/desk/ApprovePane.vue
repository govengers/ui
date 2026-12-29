<script setup lang="ts">
// A question to the person: who asks and until when, what was found out about it, what the document
// says, who else decides. The answer itself is in DecisionPane.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ApprovalRoute from '../../../../../ui/blocks/ApprovalRoute/ApprovalRoute.vue'
import Checklist from '../../../../../ui/blocks/Checklist/Checklist.vue'
import type { Check } from '../../../../../ui/blocks/Checklist/checklist'
import type { Id } from '../model/types'
import { routeSteps } from '../parts/route'
import { useWords } from '../words'
import type { DeskItem } from '../world'
import ChangeList from '../parts/ChangeList.vue'
import FactList from './FactList.vue'
import { useCheckText } from './findings'
import PlaceRow from '../parts/PlaceRow.vue'

const props = defineProps<{ item: DeskItem; /** On the page of the document: its head says until when, its details hold the facts. */ within?: boolean }>()
const emit = defineEmits<{ open: [id: Id, marked: string[]]; shown: [] }>()
const { t } = useI18n()
const words = useWords()
const route = computed(() => props.item.route!)
const textOf = useCheckText()
/** A finding never stands in the way: whoever decides may know the reason. */
const checks = computed(() => props.item.checks.map((check): Check => ({
  key: check.id, label: textOf(check, props.item.names), state: check.ok ? 'done' : 'warning',
  action: check.ok || !check.document ? undefined : t(check.id === 'offer' ? 'documents.desk.checks.openOffer' : 'documents.desk.checks.openOther'),
})))
const found = (key: string) => props.item.checks.find(({ id }) => id === key)
const linesOf = (key: string) => found(key)?.lines ?? []
function openOther(key: string): void {
  const other = found(key)?.document
  if (other !== undefined) emit('open', other, linesOf(key).map(({ block }) => block))
}
/** What the changes say already is not said again as a fact. */
const facts = computed(() => {
  const changed = new Set(props.item.changes?.list.map(({ id }) => id))
  return props.item.document.fields.filter(({ anchor }) => anchor === null || !changed.has(anchor.split('.')[0]!))
})
</script>

<template>
  <div class="asked">
    <div class="who">
      <p>{{ t('documents.desk.asked', { person: route.askedByName, when: words.since(route.at) }) }} <span v-if="!within" :class="{ late: route.overdue }">{{ t('documents.desk.dueLine', { due: words.due(route.due) }) }}</span></p>
      <p v-if="route.message" class="message"><q>{{ route.message }}</q></p>
    </div>
    <Checklist v-if="checks.length > 0" :title="t('documents.desk.checks.title')" :checks="checks" @settle="openOther">
      <template #detail="{ check }">
        <PlaceRow v-for="line in linesOf(check.key)" :key="line.block" :block="line.block" :label="t('documents.parts.showOnPage', { field: line.text })" @shown="$emit('shown')">{{ t('documents.desk.checks.offerLine', { text: line.text, billed: `${line.billed} ${line.unit}`, offered: `${line.offered} ${line.unit}` }) }}</PlaceRow>
      </template>
    </Checklist>
    <ChangeList v-if="item.changes && item.changes.list.length > 0" :document="item.document.id" :changes="item.changes" @shown="$emit('shown')" />
    <FactList v-if="!within && facts.length > 0" :fields="facts" :names="item.names" @shown="$emit('shown')" />
    <section :aria-label="t('documents.desk.people')"><ApprovalRoute :steps="routeSteps(route)" :asked-at="route.at" /></section>
  </div>
</template>

<style scoped>
.asked { display: grid; }
.asked > * { padding-block: var(--ui-space-3); }
.asked > * + * { border-block-start: 1px solid var(--ui-divider); }
.asked > :first-child { padding-block-start: 0; }
.asked > :last-child { padding-block-end: 0; }
.who { display: grid; gap: var(--ui-space-2); }
.who p { margin: 0; color: var(--ui-ink-2); text-wrap: pretty; }
.who .message { color: var(--ui-ink); }
.late { color: var(--ui-danger); }
</style>
