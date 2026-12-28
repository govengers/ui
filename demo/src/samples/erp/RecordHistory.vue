<script setup lang="ts">
// Who did what with a record, the newest first. Every record of the application has one: the entries
// come with the commands (their `note`), the sentences are the messages `erp.history`.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import Activity from '../../../../ui/blocks/Activity/Activity.vue'
import type { ActivityEntry } from '../../../../ui/blocks/Activity/activity'
import { useWords } from './words'
import { live, type FilterOf } from './world'

const props = withDefaults(defineProps<{ id: string; limit?: number }>(), { limit: 5 })
const { t } = useI18n()
const words = useWords()
const own = (): FilterOf<'history'> => ({ where: { and: [{ field: 'records', op: 'has', value: props.id }] } })
const history = useLiveList(live.history, { filter: own(), sort: ['-at'], limit: 100 })
watch(() => props.id, () => { history.filter.value = own() })
const entries = computed(() => history.items.value.map((entry): ActivityEntry => ({ id: entry.id, at: entry.at, what: words.value.say(`erp.history.${entry.kind}`, entry.data, typeof entry.data['scrap'] === 'number' ? entry.data['scrap'] : undefined), result: entry.byName })))
</script>

<template>
  <Activity :entries="entries" order="newest" :limit="limit" :label="t('erp.historyOf', { id })" :loading="history.loading.value" :error="history.error.value && t('erp.historyFailed')" @retry="history.retry" />
</template>
