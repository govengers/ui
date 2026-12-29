<script setup lang="ts">
// The tile that leads: what is to be done today, and doing it. The one that has waited longest has the
// primary Button. What was shipped leaves the list, the others close up, and the sentence counts along.
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import BrandPanel from '../../ui/BrandPanel/BrandPanel.vue'
import Button from '../../ui/Button/Button.vue'
import ItemList from '../../ui/ItemList/ItemList.vue'
import { formatNumber } from '../../ui/format'
import { useSteady } from '../../ui/steady'
import Says from './Says.vue'
import { useToShip, type ToShipProps } from './shipments'

const props = defineProps<ToShipProps>()
const { t, locale } = useI18n()
const { to, total, items, sentence, shipping, ship } = useToShip(props)
// The next Ship comes to where the last one was, also when somebody else has shipped: a press is for the row one saw.
const steady = useSteady(() => items.value.map(({ id }) => id).join() || undefined)
</script>

<template>
  <section class="to-ship" :aria-label="t('home.mosaic.toShip.list')">
    <!-- With nothing to do the look has its drawing there. -->
    <BrandPanel :plain="total !== 0" :shape="total === 0 ? 'band' : 'panel'">
      <Says leads :sentence="sentence" :loading="orders.loading.value" />
      <ItemList v-if="total !== 0" class="to-ship__rows" v-bind="steady" :label="t('home.mosaic.toShip.list')" :items="items" :follow="false" of="paid" :loading="orders.loading.value" :loading-rows="3" :error="orders.error.value && t('ui.emptyFailed')">
        <template #action="{ item }"><Button :variant="item.id === items[0]?.id ? 'primary' : 'secondary'" data-action="shipOrders" :aria-label="t('home.mosaic.toShip.shipOne', { number: item.number })" :loading="shipping.includes(item.id)" @click="ship(item)">{{ t('home.mosaic.toShip.ship') }}</Button></template>
      </ItemList>
      <Button v-if="blank && total === 0" class="to-ship__next" to="/customers">{{ t('home.mosaic.toShip.customers') }}</Button>
      <RouterLink v-else-if="total! > items.length" class="to-ship__more" :to="to">{{ t('home.mosaic.all', { n: formatNumber(total!, locale) }) }}</RouterLink>
    </BrandPanel>
  </section>
</template>

<style scoped>
.to-ship { display: grid; min-width: 0; border-radius: var(--ui-radius-card); overflow: clip; & > :deep(.ui-brand-panel) { border-radius: inherit; } }
/* The text of the rows stands under the sentence, and what lies under a row reaches past it. */
.to-ship__rows { --ui-list-p: var(--ui-brand-p); margin-inline: calc(-1 * var(--ui-brand-p)); padding-block-start: var(--ui-space-4); }
/* The work is read from further away than what the other tiles say about it. */
.to-ship__rows :deep(:is(.ui-item__title, .ui-item__end)) { font-size: var(--ui-text-md); }
/* A phone has room for who gets it and for the act. What they paid stands in the order. */
@container mosaic (max-width: 25rem) { .to-ship__rows { & :deep(.ui-item__end) { display: none; } & :deep(.ui-item__text) { white-space: normal; text-wrap: balance; } } }
/* What went wrong stands as near to its heading as in the other tiles. */
.to-ship__rows:has(> .ui-item-list__none) { padding-block-start: 0; }
.to-ship__more { align-self: start; font-size: var(--ui-text-sm); }
@media (pointer: coarse) { .to-ship__more { display: inline-flex; align-items: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); } }
.to-ship__next { align-self: start; margin-block-start: var(--ui-space-4); }
</style>
