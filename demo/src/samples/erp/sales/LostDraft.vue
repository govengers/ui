<script setup lang="ts">
// A draft became an order, or went, while somebody was changing it here: nothing he wrote is lost.
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'

defineProps<{ order: string }>()
defineEmits<{ take: [] }>()
const { t } = useI18n()
</script>

<template>
  <Banner variant="warning">{{ t('erp.draft.confirmed', { order }) }}<template #action><Button size="sm" @click="$emit('take')">{{ t('erp.draft.keepMine') }}</Button></template></Banner>
</template>
