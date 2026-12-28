<script setup lang="ts">
// The one step that settles a need, at the end of its row: a call, or the way to the page where the answer is given.
import { useI18n } from 'vue-i18n'
// In a project: import type { Need } from '@/api/api'
import type { Need } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'

defineProps<{ need: Need; busy?: boolean | undefined }>()
const emit = defineEmits<{ take: [] }>()
const { t } = useI18n()
const calls = { pay: 'payOrders', ship: 'shipOrders', confirm: 'confirmOrder', retry: 'retryJob' } as const
</script>

<template>
  <Button v-if="need.act === 'answer'" size="sm" variant="ghost" :to="need.route ?? undefined">{{ t('home.watch.answer') }}</Button>
  <Button v-else size="sm" variant="ghost" :data-action="calls[need.act]" :loading="busy" @click="emit('take')">{{ t(`home.watch.${need.act}`) }}</Button>
</template>
