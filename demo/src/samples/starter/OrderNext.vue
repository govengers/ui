<script setup lang="ts">
// OrderNext: the one step that comes next for an order, at the foot of its preview. Once it is done the next
// one stands in its place, and a second press is not meant for that.
import { computed, ref } from 'vue'
import type { Order } from '@/fake/api'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import { useSteady } from '../../../../ui/steady'
import type { NextStep } from './orders'

const props = defineProps<{ order: Order; next: (order: Order) => NextStep | undefined }>()
const step = computed(() => props.next(props.order))
const steady = useSteady(() => step.value?.label)
const busy = ref(false)
async function go(): Promise<void> {
  busy.value = true
  await step.value?.run()
  busy.value = false
}
</script>

<template>
  <span v-bind="steady"><Button v-if="step" variant="primary" :data-action="step.action" :loading="busy" @click="go"><template #icon><Icon :name="step.icon" /></template>{{ step.label }}</Button></span>
</template>
