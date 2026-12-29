<script setup lang="ts">
// Who did what with a record, the newest first. Every record of the application has one: the entries
// come with the commands (their `note`), the sentences are the messages `erp.history`.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import Activity from '../../../../ui/blocks/Activity/Activity.vue'
import type { ActivityEntry } from '../../../../ui/blocks/Activity/activity'
import { recordNumber, recordRoute } from './records'
import { useWords } from './words'
import { live, type FilterOf } from './world'

const props = withDefaults(defineProps<{ id: string; limit?: number }>(), { limit: 5 })
const { t } = useI18n()
const words = useWords()
const own = (): FilterOf<'history'> => ({ where: { and: [{ field: 'records', op: 'has', value: props.id }] } })
const history = useLiveList(live.history, { filter: own(), sort: ['-at'], limit: 100 })
watch(() => props.id, () => { history.filter.value = own() })
/** The other record a sentence names leads to it: "MO-2207 planned" in the history of its sales order. */
function linked(said: string): Pick<ActivityEntry, 'what' | 'object'> {
  const other = said.match(new RegExp(recordNumber, 'g'))?.find((number) => number !== props.id)
  return other === undefined ? { what: said } : { what: said.replace(other, '{object}'), object: { label: other, to: recordRoute(other) } }
}
const entries = computed(() => history.items.value.map((entry): ActivityEntry => ({
  id: entry.id, at: entry.at, result: entry.byName, ...linked(words.value.say(`erp.history.${entry.kind}`, entry.data, typeof entry.data['scrap'] === 'number' ? entry.data['scrap'] : undefined)),
})))
</script>

<template>
  <Activity :entries="entries" order="newest" :limit="limit" :label="t('erp.historyOf', { id })" :loading="history.loading.value" :error="history.error.value && t('erp.historyFailed')" @retry="history.retry" />
</template>

<style scoped>
/* It is always a number: it stays in one line. */
:deep(.ui-activity-row__object) { white-space: nowrap; }
</style>
