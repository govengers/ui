<script setup lang="ts">
// The four things there are to know about a document beside its pages. At the head of the pane next to
// them; on a phone at the head of the sheet that opens over them.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Tabs, { type TabItem } from '../../../../../ui/Tabs/Tabs.vue'
import { tabs, type DocumentTab } from './address'

const props = defineProps<{ versions: number | undefined }>()
const tab = defineModel<DocumentTab>({ required: true })
const { t } = useI18n()
const items = computed(() => tabs.map((value): TabItem => ({ value, label: t(`documents.document.tabs.${value}`), ...(value === 'versions' && props.versions !== undefined ? { count: props.versions } : {}) })))
</script>

<template><Tabs id="document" v-model="tab" size="sm" :items="items" :label="t('documents.document.panel')" /></template>
