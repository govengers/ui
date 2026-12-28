<script setup lang="ts">
// A question to the person: who asks and until when, what was found out about it, what the document
// says, who else decides. The answer itself is in DecisionPane.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ApprovalRoute from '../../../../../ui/blocks/ApprovalRoute/ApprovalRoute.vue'
import type { Id } from '../model/types'
import { routeSteps } from '../parts/route'
import { useWords } from '../words'
import type { DeskItem } from '../world'
import ChangeList from './ChangeList.vue'
import CheckList from './CheckList.vue'
import FactList from './FactList.vue'

const props = defineProps<{ item: DeskItem }>()
defineEmits<{ open: [id: Id, marked: string[]]; shown: [] }>()
const { t } = useI18n()
const words = useWords()
const route = computed(() => props.item.route!)
/** What the changes say already is not said again as a fact. */
const facts = computed(() => {
  const changed = new Set(props.item.changes?.list.map(({ id }) => id))
  return props.item.document.fields.filter(({ anchor }) => anchor === null || !changed.has(anchor.split('.')[0]!))
})
</script>

<template>
  <div class="asked">
    <div class="who">
      <p>{{ t('documents.desk.asked', { person: route.askedByName, when: words.since(route.at) }) }} <span :class="{ late: route.overdue }">{{ t('documents.desk.dueLine', { due: words.due(route.due) }) }}</span></p>
      <p v-if="route.message" class="message">{{ route.message }}</p>
    </div>
    <CheckList v-if="item.checks.length > 0" :checks="item.checks" :names="item.names" @open="(id, marked) => $emit('open', id, marked)" @shown="$emit('shown')" />
    <ChangeList v-if="item.changes && item.changes.list.length > 0" :changes="item.changes" @shown="$emit('shown')" />
    <FactList v-if="facts.length > 0" :fields="facts" :names="item.names" @shown="$emit('shown')" />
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
