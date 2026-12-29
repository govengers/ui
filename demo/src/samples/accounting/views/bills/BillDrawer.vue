<script setup lang="ts">
// The drawer over a list of bills. `v-model` is the id in the address, empty while it is closed.
import { computed } from 'vue'
import DetailDrawer from '../../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import ReadFailed from '../../parts/ReadFailed.vue'
import { books } from '../../state/books'
import { supplierOf } from '../../state/derived'
import { reading } from '../../state/start'
import BillDetail from './BillDetail.vue'

/** The rows of the list in their order: J and K walk through them. */
defineProps<{ ids: readonly string[] }>()
const id = defineModel<string>({ required: true })
/** While the books are read there is nothing to show of them yet: it opens when they are there. */
const bill = computed(() => (reading.value === 'loading' ? undefined : books.bills[id.value]))
</script>

<template>
  <DetailDrawer :model-value="bill ? id : null" :ids="[...ids]" :item="bill" :title="bill && `${supplierOf(bill.supplier)?.name}, ${bill.no}`" @update:model-value="id = String($event ?? '')">
    <template #default="{ item }"><ReadFailed live="off" /><BillDetail v-if="item" :key="item.id" :bill="item" /></template>
  </DetailDrawer>
</template>
