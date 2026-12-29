<script setup lang="ts">
// The order to one supplier as it stands: one press sends it out. It stands where the sums of the items
// stand and says what they come to with the freight; above the limit it asks for a yes instead.
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { errorText } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import { approvalLimit } from '../data/catalogue'
import { useWords } from '../words'
import type { BasketOrder } from './basket'

const props = defineProps<{ order: BasketOrder; /** Something of it has to go out today. */ urgent: boolean; /** What the freight costs, for where its column is not. */ freight: string }>()
const emit = defineEmits<{ placed: [items: string[]]; /** This one is ticked and has no quantity. */ missing: [item: string] }>()
const { t } = useI18n()
const words = useWords()
const send = useCommands()

const asks = computed(() => props.order.total > approvalLimit)
const label = computed(() => t(asks.value ? 'erp.buy.askFor' : 'erp.buy.orderItems', { n: props.order.lines.length, total: words.value.money(props.order.total) }, props.order.lines.length))
const busy = ref(false)
/** Why it did not go out; ticks and quantities stay. */
const refused = ref<string>()
watch(() => JSON.stringify(props.order), () => { refused.value = undefined })
const id = useId()
async function place(): Promise<void> {
  if (busy.value) return
  const { supplier, lines, empty } = props.order
  refused.value = undefined
  if (empty !== undefined) {
    refused.value = t('erp.buy.noQuantity', { name: empty.name })
    return emit('missing', empty.item)
  }
  busy.value = true
  try {
    await send('placePurchase', { body: { supplier, lines: lines.map(({ item, quantity }) => ({ item, quantity })) }, onFailure: 'throw' })
    emit('placed', lines.map((line) => line.item))
  } catch (failure) {
    refused.value = errorText(failure, t)
  }
  busy.value = false
}
</script>

<template>
  <span class="place">
    <span v-if="refused" class="refused" role="alert">{{ refused }}</span>
    <span v-if="asks" :id="id" class="limit">{{ t('erp.buy.aboveLimit', { limit: words.money(approvalLimit) }) }}</span>
    <span class="freight">{{ freight }}</span>
    <Button size="sm" :variant="urgent ? 'primary' : 'secondary'" data-action="placePurchase" :loading="busy" :disabled="order.lines.length === 0 && order.empty === undefined" :aria-describedby="asks ? id : undefined" @click="place">{{ label }}</Button>
  </span>
</template>

<style scoped>
.place { display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--ui-space-1) var(--ui-space-4); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.refused, .limit { flex-basis: 100%; white-space: normal; }
.refused { color: var(--ui-danger); }
.limit { color: var(--ui-ink-2); }
/* Without a column of its own it stands under the button, and on a phone beside it, under the name of the supplier. */
.freight { order: 1; flex: 1 1 100%; max-width: 12rem; color: var(--ui-ink-2); text-wrap: balance; white-space: normal; }
@container (min-width: 54rem) { .freight { display: none; } }
@container (max-width: 53.99rem) { .place { padding-block: var(--ui-space-1); } }
@container (max-width: 34rem) {
  .place { width: calc(100cqi - 2 * var(--ui-table-inset)); justify-content: space-between; padding-block-end: var(--ui-space-2); white-space: normal; text-align: start; }
  .freight { order: 0; flex: 0 1 auto; max-width: none; }
  /* On the same side, whether the freight leaves room beside it or not. */
  .place > :last-child { margin-inline-start: auto; }
}
</style>
