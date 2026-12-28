<script setup lang="ts">
// The parts that run out, grouped by what hangs on them: a customer, the hall, or only an order that
// has to go out in time.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ItemGroup, ListItem } from '../../../../../ui/ItemList/items'
import { useWords } from '../words'
import type { ShortageRow } from '../world/reads'

const props = defineProps<{ rows: readonly ShortageRow[]; current: string | undefined; loading: boolean; /** The arrows open what they come to: only where it stands beside the list. */ follow: boolean }>()
const emit = defineEmits<{ choose: [item: string] }>()
const { t } = useI18n()
const words = useWords()

const missing = (row: ShortageRow): string => t(row.lasts ? 'erp.shortages.from' : 'erp.shortages.on', { quantity: words.value.quantity(row.short, row.unit), day: words.value.day(row.day) })
/** What to know beside it: who waits, or until when to act. */
function note({ orders, waits, act }: ShortageRow): Pick<ListItem, 'note' | 'tone'> {
  if (orders > 0) return { note: t('erp.shortages.orders', { n: orders }, orders), tone: 'danger' }
  if (waits.length > 0) return { note: t('erp.shortages.waits', { order: waits[0]!, n: waits.length }, waits.length), tone: 'warning' }
  return act === null ? {} : { note: t(act.what === 'approve' ? 'erp.shortages.approveBy' : 'erp.shortages.orderBy', { day: words.value.day(act.by) }) }
}
const groups = computed((): ItemGroup[] => (['late', 'waits', 'soon'] as const).map((group) => ({
  id: group, label: t(`erp.shortages.group.${group}`), items: props.rows.filter((row) => row.group === group).map((row) => ({ id: row.item, title: row.name, text: missing(row), ...note(row) })),
})))
/** A part that is covered has left the list and stays open beside it: then no row is marked. */
const marked = computed(() => (props.rows.some((row) => row.item === props.current) ? props.current! : null))
</script>

<template>
  <ItemList
    :label="t('erp.shortages.list')" :level="2" :groups="loading ? [] : groups" :loading="loading" :loading-rows="7" :follow="follow"
    :model-value="marked" @update:model-value="(id) => id && follow && emit('choose', id)" @open="emit('choose', $event.id)"
  >
    <!-- The last one that was settled is still open beside it. -->
    <template #empty>{{ t('erp.shortages.emptyTitle') }}</template>
  </ItemList>
</template>
