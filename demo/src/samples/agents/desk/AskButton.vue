<script setup lang="ts">
// "Ask about it", in the head of whatever is open, so that the foot holds the decision and nothing else. On a phone the sign alone.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'

defineProps<{ single: boolean }>()
const { t } = useI18n()
</script>

<template>
  <Button v-if="single" variant="ghost" :label="t('agents.desk.act.ask')"><template #icon><Icon name="message-square" /></template></Button>
  <Button v-else variant="ghost" size="sm"><template #icon><Icon name="message-square" /></template>{{ t('agents.desk.act.ask') }}</Button>
</template>
