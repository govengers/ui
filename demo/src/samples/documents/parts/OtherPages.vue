<script setup lang="ts">
// The pages of a second document and the lines somebody wants to hold against the first.
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import { useMarkLink } from '../../../../../ui/blocks/PageViewer/pages'
import type { Scale } from '../../../../../ui/zoom'
import { useWords } from '../words'
import type { ShownDocument } from '../world'
import DocumentPages from './DocumentPages.vue'

const props = defineProps<{ document: ShownDocument; marked?: readonly string[] | undefined; /** Two lie side by side: each says its name. */ beside?: boolean; /** The version that is the current one, when these are the pages of another. */ current?: number | undefined }>()
const zoom = defineModel<Scale>('zoom', { default: 'auto' })
const { t } = useI18n()
const words = useWords()
const link = useMarkLink()
const marks = computed(() => (props.marked ?? []).map((id) => ({ id, label: '' })))
onMounted(() => { if (props.marked?.[0]) link.show(props.marked[0]) })
</script>

<template>
  <DocumentPages v-model:zoom="zoom" class="other" :title="document.title" :version="{ ...document, id: `${document.id}/${document.version}` }" :marks="marks" :link="link" :unread="document.type === null">
    <template v-if="beside" #start><h3>{{ document.title }}</h3><p>{{ t(`documents.words.source.${document.source}`) }}, {{ words.since(document.arrivedAt) }}</p></template>
    <template v-if="current !== undefined && current !== document.version" #lead><Banner variant="info" live="off">{{ t('documents.document.older', { n: document.version, all: current }) }}</Banner></template>
  </DocumentPages>
</template>

<style scoped>
.other { block-size: 100%; min-block-size: 30rem; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-control); overflow: hidden; }
h3 { overflow: hidden; margin: 0; font-size: var(--ui-text-sm); text-overflow: ellipsis; white-space: nowrap; }
p { margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-xs); }
</style>
