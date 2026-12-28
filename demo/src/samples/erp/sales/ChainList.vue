<script setup lang="ts">
// Why an order ships on its day, where a time axis has no room: the same steps and parts as a list in
// the order they are due, each with its day at the end.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ItemGroup, ListItem } from '../../../../../ui/ItemList/items'
import { recordRoute } from '../records'
import { useWords } from '../words'
import type { ShownChainLine, ShownMissing } from '../world/orderReads'
import type { SalesRow } from '../world/rows'
import { decisive, headOf, trucksOf } from './chain'

const props = defineProps<{ order: SalesRow; lines: readonly ShownChainLine[] | undefined; error: boolean }>()
defineEmits<{ retry: [] }>()
const folded = defineModel<string[]>('folded', { required: true })
const { t } = useI18n()
const words = useWords()
const router = useRouter()
const linkTo = (id: string) => recordRoute(id, (route) => router.hasRoute(route))

function partItem(id: string, part: ShownMissing, late: boolean): ListItem {
  const last = part.comes.at(-1)
  const note = part.open > 0 ? t('erp.why.notOrdered') : last?.was ? words.value.say('erp.why.was', { was: last.was }) : undefined
  return {
    id: `${id} ${part.item}`, title: part.name, end: words.value.day(part.day), text: words.value.say('erp.why.short', { missing: String(part.missing), needed: String(part.needed) }),
    note, tone: late ? 'danger' : undefined, icon: late ? 'triangle-exclamation-point' : 'package', to: linkTo(part.item),
  }
}
const groups = computed((): ItemGroup[] => {
  const cause = decisive(props.lines ?? [])
  const lines = props.lines ?? []
  const folds = lines.filter((line) => line.steps.length > 0).length > 1
  const found = lines.map((line, index): ItemGroup => ({
    id: `line-${index}`, label: headOf(line, lines), count: false, folds,
    items: [
      ...line.steps.flatMap((step): ListItem[] => [
        ...line.missing.filter((part) => part.op === step.op).map((part) => partItem(`line-${index}`, part, part === cause?.part)),
        { id: `${line.made} ${step.op}`, title: t(`erp.op.${step.op}`), end: words.value.day(step.day), text: step.state === 'running' || step.state === 'paused' ? t('erp.why.stepNote', { made: step.made, quantity: line.quantity }) : undefined, icon: step.state === 'done' ? 'check' : 'factory', to: line.made === null ? undefined : linkTo(line.made) },
      ]),
      ...(line.steps.length === 0 ? line.missing.map((part) => partItem(`line-${index}`, part, part === cause?.part)) : []),
    ],
  })).filter((group) => group.items.length > 0)
  const trucks = found.length > 0 ? trucksOf(lines, props.order) : []
  found.push({ id: 'truck', label: t('erp.why.truck'), count: false, items: trucks.map(({ ships, promised, late }, index) => ({ id: `ships-${index}`, title: t('erp.why.ships'), end: words.value.day(ships), text: late > 0 ? words.value.say('erp.order.wasPromised', { day: promised }) : t('erp.asPromised'), icon: 'truck' })) })
  return found
})
</script>

<template>
  <ItemList v-model:folded="folded" :label="t('erp.why.label', { id: order.id })" :groups="groups" :follow="false" :loading="lines === undefined && !error" :error="error ? t('erp.why.chainFailed') : undefined" @retry="$emit('retry')" />
</template>
