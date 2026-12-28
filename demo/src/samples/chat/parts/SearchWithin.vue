<script setup lang="ts">
// The search over everything, narrowed to one conversation: one types only the words.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { Id } from '../types'
import { useWords } from '../words'

defineProps<{ conversation: Id }>()
const { t } = useI18n()
const words = useWords()
</script>

<template>
  <Button variant="ghost" :label="t('chat.results.within', { name: words.where(conversation) })" :to="{ name: 'search', query: { in: conversation } }"><template #icon><Icon name="search" /></template></Button>
</template>
