<script setup lang="ts">
// The drawer over a list of bills. `v-model` is the id in the address, empty while it is closed.
import { computed } from 'vue'
import DetailDrawer from '../../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import { books } from '../../state/books'
import { supplierOf } from '../../state/derived'
import BillDetail from './BillDetail.vue'

/** The rows of the list in their order: J and K walk through them. */
defineProps<{ ids: readonly string[] }>()
const id = defineModel<string>({ required: true })
const bill = computed(() => books.bills[id.value])
</script>

<template>
  <DetailDrawer :model-value="bill ? id : null" :ids="[...ids]" :item="bill" :title="bill && `${supplierOf(bill.supplier)?.name}, ${bill.no}`" @update:model-value="id = String($event ?? '')">
    <template #default="{ item }"><BillDetail v-if="item" :key="item.id" :bill="item" /></template>
  </DetailDrawer>
</template>
