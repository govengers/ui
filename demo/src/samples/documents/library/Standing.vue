<script setup lang="ts">
// How a document stands, where that is not the normal case: "Waits for Marta", "Back with Jonas", "On hold".
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { ShownDocument } from '../world'
import { standing } from './facts'

const props = defineProps<{ document: ShownDocument; /** In a list: a colleague by the first name. */ inRow?: boolean }>()
const { t } = useI18n()
const now = computed(() => standing(props.document, t, props.inRow))
</script>

<template><span v-if="now" class="standing" :data-tone="now.tone"><Icon :name="now.icon" size="sm" />{{ now.text }}</span></template>

<style scoped>
.standing { color: var(--ui-ink-2); }
.standing > .ui-icon { margin-inline-end: var(--ui-space-1); vertical-align: -0.125em; }
.standing[data-tone="warning"] { color: var(--ui-warning-ink); }
</style>
