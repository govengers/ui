<script setup lang="ts">
// The trucks as somebody at the dock thinks of them: here, still to come today, missing, later, done.
// One field finds any of them by what is in the hand: the number on the note, an item, a supplier.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ItemGroup, ListItem } from '../../../../../ui/ItemList/items'
import { useOutbox } from '../outbox'
import { useWords } from '../words'
import type { Delivery, Stage } from '../world/incoming'
import { useCounts } from './counts'
import ScanField from './ScanField.vue'

const props = defineProps<{ deliveries: readonly Delivery[]; current: string | undefined; loading: boolean; /** The arrows open what they come to: only where it stands beside the list. */ follow: boolean }>()
const emit = defineEmits<{ choose: [id: string]; /** By a code: with the item, when it was the code of one. */ found: [id: string, item?: string] }>()
const { t } = useI18n()
const words = useWords()
const { counts } = useCounts()
const outbox = useOutbox()

const text = ref('')
const folded = ref(['later'])
const matches = (delivery: Delivery, wanted: string): boolean => [delivery.id, delivery.supplierName, ...delivery.lines.flatMap((line) => [line.item, line.name])].some((word) => word.toLowerCase().includes(wanted))
const search = (wanted: string): Delivery[] => props.deliveries.filter((each) => matches(each, wanted.trim().toLowerCase()))
const shown = computed(() => search(text.value))

/** Booked in today, all of it or a part: it is looked for there, whenever the rest may come. */
const groupOf = ({ stage, booked }: Delivery): Stage => (stage !== 'gate' && booked.length > 0 ? 'done' : stage)

function end(delivery: Delivery): string {
  const { stage, dock, arrivedAt, announced, due, booked } = delivery
  if (stage === 'gate') return t('erp.receive.dockSince', { dock: dock ?? '', time: words.value.time(arrivedAt ?? '') })
  if (groupOf(delivery) === 'done') return words.value.time(booked.at(-1)?.at ?? '')
  return announced === null ? words.value.day(due ?? '') : `${announced[0]} – ${announced[1]}`
}
/** What to know beyond what is in it: a count that was begun, who waits, how late it is. */
function note(delivery: Delivery): Pick<ListItem, 'note' | 'tone'> {
  const { id, stage, waits, late, overdue, lines, due } = delivery
  const [unsent] = outbox.of('bookReceipt', id)
  if (unsent !== undefined) return unsent.refused === undefined ? { note: t('erp.receive.notSent'), tone: 'warning' } : { note: t('erp.receive.refused'), tone: 'danger' }
  const open = lines.filter((line) => line.open > 0)
  const checked = open.filter((line) => counts[id]?.lines[line.item]?.checked).length
  if (stage === 'gate' && checked > 0 && open.length > 1) return { note: t('erp.receive.countedOf', { n: checked, of: open.length }) }
  if (stage !== 'done' && groupOf(delivery) === 'done') return { note: t('erp.receive.restOn', { day: words.value.day(due ?? '') }) }
  if (stage === 'overdue') return { note: t('erp.receive.daysOverdue', { n: overdue }, overdue), tone: late ? 'danger' : 'warning' }
  if (waits.length > 0 && stage !== 'done') return { note: t('erp.receive.waitFor', { order: waits[0], n: waits.length }, waits.length), tone: late ? 'danger' : 'warning' }
  return {}
}
/** What is on the truck, or what came with it. */
const inIt = (delivery: Delivery): { quantity: number; unit: string; name: string }[] =>
  delivery.lines.map(({ open, received, unit, name }) => ({ unit, name, quantity: groupOf(delivery) === 'done' ? received : open })).filter(({ quantity }) => quantity > 0)
const row = (delivery: Delivery): ListItem => ({
  id: delivery.id, title: delivery.supplierName, end: end(delivery), ...note(delivery),
  // Its number is what stands on the paper in the hand.
  text: [delivery.id, ...inIt(delivery).map(({ quantity, unit, name }) => `${words.value.quantity(quantity, unit)} ${name}`)].join(', '),
})
const groups = computed((): ItemGroup[] => (['gate', 'today', 'overdue', 'later', 'done'] as const satisfies readonly Stage[]).map((stage) => ({
  id: stage, label: t(`erp.receive.stage.${stage}`), items: shown.value.filter((each) => groupOf(each) === stage).map(row),
  folds: stage === 'later' && text.value === '', empty: stage === 'gate' && text.value === '' ? t('erp.receive.noTruck') : undefined,
})))

function take(wanted: string): string | undefined {
  const all = search(wanted)
  const exact = all.filter((each) => each.id === wanted.toUpperCase())
  const here = all.filter((each) => each.stage === 'gate')
  // What is in the hand came with a truck that is here. Two that could be meant stay in the list, for a person to choose.
  const [found, ...others] = exact.length > 0 ? exact : here.length > 0 ? here : all
  if (found === undefined) return t('erp.receive.noMatch', { text: wanted })
  if (others.length > 0) return t('erp.receive.several', { n: others.length + 1, text: wanted })
  emit('found', found.id, found.lines.find((line) => line.item === wanted.toUpperCase() && line.open > 0)?.item)
  return undefined
}

const field = useTemplateRef('field')
const list = useTemplateRef<{ focus(): void }>('list')
defineExpose({ focus: () => field.value?.focus() })
</script>

<template>
  <div class="find" @keydown.down.prevent="list?.focus()"><ScanField ref="field" v-model="text" :label="t('erp.receive.find')" :take="take" /></div>
  <ItemList
    ref="list" class="rows" v-model:folded="folded" :label="t('erp.receive.list')" :level="2" :of="text" :groups="loading ? [] : groups" :loading="loading" :follow="follow"
    :model-value="current ?? null" @update:model-value="(id) => id && follow && emit('choose', id)" @open="emit('choose', $event.id)"
  />
</template>

<style scoped>
/* What is on the truck is read before who waits for it. */
.rows { --ui-list-text: auto; }
.find { padding: var(--ui-space-4) var(--ui-page-p) var(--ui-space-2); }
</style>
