<script setup lang="ts">
// An invoice that is out, while the books are read: its number says already that nobody writes on it, so
// what comes is what was sent, in the places it will stand in, and no form.
import { useI18n } from 'vue-i18n'
import DescriptionList from '../../../../../../ui/DescriptionList/DescriptionList.vue'
import LineItems from '../../../../../../ui/blocks/LineItems/LineItems.vue'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'

defineProps<{ /** As in IssuedInvoice: two short columns, and what can be done with it under the amount. */ narrow: boolean }>()
const { t } = useI18n()
const facts = ['customer', 'address', 'date', 'delivered', 'due'] as const
</script>

<template>
  <div class="issued" aria-busy="true">
    <div><Skeleton class="figure" width="9rem" /><Skeleton width="12rem" /></div>
    <Skeleton v-if="narrow" shape="rect" width="13rem" height="var(--ui-control-h)" />
    <DescriptionList :items="facts.map((key) => ({ key, label: t(`accounting.invoice.field.${key}`) }))" :stacked="narrow" loading />
    <LineItems readonly loading :model-value="[]" :units="[]" :taxes="[]" :label="t('accounting.invoice.lines')" />
  </div>
</template>

<style scoped>
.issued { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); container-type: inline-size; }
.figure { font-size: var(--ui-text-2xl); line-height: var(--ui-leading-tight); }
</style>
