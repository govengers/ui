<script setup lang="ts">
// The two answers to somebody who asks: the same two, in this order, wherever a document is decided.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { ariaKeys } from '../../../../../ui/shortcuts'

defineProps<{ /** The page has keys for them, and this is the place that says so. */ keys?: boolean; /** What the yes is about: "Approve version 4". */ approve?: string | undefined; busy: boolean }>()
defineEmits<{ approve: []; sendBack: [] }>()
const { t } = useI18n()
</script>

<template>
  <Button aria-haspopup="dialog" data-action="sendBackDocument" :disabled="busy" :aria-keyshortcuts="keys ? ariaKeys('r') : undefined" @click="$emit('sendBack')">{{ t('documents.desk.sendBack') }}</Button>
  <Button variant="primary" data-action="approveDocument" :aria-keyshortcuts="keys ? ariaKeys('a') : undefined" :loading="busy" @click="$emit('approve')">{{ approve ?? t('documents.desk.approveAction') }}</Button>
</template>
