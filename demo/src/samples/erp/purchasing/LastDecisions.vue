<script setup lang="ts">
// What was decided last, for the moment when nothing waits any more: the way to look at it again.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import Activity from '../../../../../ui/blocks/Activity/Activity.vue'
import type { ActivityEntry } from '../../../../../ui/blocks/Activity/activity'
import { useWords } from '../words'
import { live } from '../world'

const { t } = useI18n()
const words = useWords()
const history = useLiveList(live.history, { filter: { where: { and: [{ field: 'kind', op: 'in', value: ['approved', 'returned'] }] } }, sort: ['-at'], limit: 3 })
const entries = computed(() => history.items.value.map((entry): ActivityEntry => ({ id: entry.id, at: entry.at, what: `{object}: ${words.value.say(`erp.history.${entry.kind}`, entry.data)}`, object: { label: entry.records[0]!, to: `/purchasing/${entry.records[0]}` }, result: entry.byName })))
</script>

<template>
  <section v-if="entries.length > 0"><h2>{{ t('erp.buy.lastDecisions') }}</h2><Activity :entries="entries" order="newest" :label="t('erp.buy.lastDecisions')" /></section>
</template>

<style scoped>
section { max-width: var(--ui-content-max); }
h2 { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-md); }
</style>
