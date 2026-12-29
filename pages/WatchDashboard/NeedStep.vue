<script setup lang="ts">
// The one step that settles a need, at the end of its row: a call, or the way to the page where the answer is given.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
// In a project: import type { Need } from '@/api/api'
import type { Need } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'

const props = defineProps<{ need: Need; busy?: boolean | undefined }>()
const emit = defineEmits<{ take: [] }>()
const { t } = useI18n()
const calls = { pay: 'payOrders', ship: 'shipOrders', confirm: 'confirmOrder', retry: 'retryJob' } as const
/** What it says and of which: eight times "Mark as paid" in a list of buttons is nothing to choose from. */
const name = computed(() => [t(`home.watch.${props.need.act}`), props.need.number, props.need.name].filter(Boolean).join(', '))
</script>

<template>
  <Button v-if="need.act === 'answer'" size="sm" variant="ghost" :to="need.route ?? undefined" :aria-label="name">{{ t('home.watch.answer') }}</Button>
  <Button v-else size="sm" variant="ghost" :data-action="calls[need.act]" :aria-label="name" :loading="busy" @click="emit('take')">{{ t(`home.watch.${need.act}`) }}</Button>
</template>
