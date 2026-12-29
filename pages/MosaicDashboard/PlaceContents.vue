<script setup lang="ts">
// What goes into one parcel, in two lines: how many of what. The list of the orders leaves their lines out, so each reads its own.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live } from '@/fake/api'
import { formatNumber } from '../../ui/format'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const order = useLive(live['orders.item'], () => ({ id: props.id }))
const lines = computed(() => (order.data.value?.id === props.id ? order.data.value.lines ?? [] : undefined))
const count = (n: number): string => formatNumber(n, locale.value)
/** Two articles, or one and how many there are more: the whole of it stands on the page of the order. */
const shown = computed(() => (lines.value ?? []).slice(0, lines.value?.length === 2 ? 2 : 1))
const more = computed(() => (lines.value?.length ?? 0) - shown.value.length)
</script>

<template>
  <ul v-if="!order.error.value || lines" class="contents" :aria-label="t('home.mosaic.toShip.contents')">
    <li v-for="{ article, quantity, name } in shown" :key="article">{{ count(quantity) }}&nbsp;× {{ name }}</li>
    <li v-if="more > 0">{{ t('home.mosaic.toShip.articles', { n: count(more) }, more) }}</li>
  </ul>
</template>

<style scoped>
.contents { min-height: 2lh; margin: var(--ui-space-1) 0 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
</style>
