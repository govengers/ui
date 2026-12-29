<!-- A day in the list of the orders. In two lines, and in a table beside an open order, it goes without its year while nobody can
     take it for another one: that keeps an order in two lines on a phone and leaves more of the room to the names. -->
<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatDate, formatDateTime } from '../../../../ui/format'
import { now } from '../../../../ui/now'

const props = defineProps<{ at: string | null }>()

const { locale } = useI18n({ useScope: 'global' })
const halfAYear = 182 * 86_400_000
const full = computed(() => (props.at === null ? '' : formatDate(props.at, locale.value)))
const short = computed(() => (props.at === null || Math.abs(now().getTime() - Date.parse(props.at)) > halfAYear ? full.value : formatDateTime(props.at, locale.value, { day: 'numeric', month: 'short' })))
</script>

<template><span class="full">{{ full }}</span><span class="short">{{ short }}</span></template>

<style scoped>
.short { display: none; }
@container (max-width: 46rem) {
  .full { display: none; }
  .short { display: inline; }
}
</style>
