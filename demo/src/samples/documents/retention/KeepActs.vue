<script setup lang="ts">
// What there is to decide about one document, beside the list and under its page read large: longer, on
// hold, released. The keys work in both places.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import type { ShownDocument } from '../world'
import type { Act } from './useKeeping'

const props = defineProps<{ document: ShownDocument; /** Under the page read large there is room to say the keys; the list of all keys has them already. */ large?: boolean }>()
const emit = defineEmits<{ keep: [act: Act] }>()
const { t } = useI18n()
const acts = computed(() => (props.document.hold
  ? [{ act: 'release', keys: 'r', label: t('documents.retention.release'), action: 'releaseHold' } as const]
  : [{ act: 'longer', keys: 'l', label: t('documents.retention.keepLonger'), action: 'extendRetention' } as const, { act: 'hold', keys: 'h', label: t('documents.retention.placeHold'), action: 'placeHold' } as const]))
useShortcuts(() => t('documents.retention.title'), () => acts.value.map(({ act, keys, label }) => ({ keys, label, run: () => emit('keep', act) })), { listed: !props.large })
</script>

<template>
  <Button v-for="{ act, keys, label, action } in acts" :key="act" :keys="large ? keys : undefined" :data-action="action" @click="emit('keep', act)">{{ label }}</Button>
</template>
