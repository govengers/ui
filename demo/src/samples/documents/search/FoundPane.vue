<script setup lang="ts">
// The page a passage stands on, with the words marked wherever they are in the document and a ring round
// the passage one is at.
import { computed, nextTick, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import PageViewer from '../../../../../ui/blocks/PageViewer/PageViewer.vue'
import { useMarkLink, type PageMark } from '../../../../../ui/blocks/PageViewer/pages'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import { sheetsOf } from '../papers'
import { wordsOf } from '../rules/search'
import Sheet from '../sheets/Sheet.vue'
import { useWords } from '../words'
import type { SearchHit } from '../world'

const props = defineProps<{ hit: SearchHit; /** The passage. */ block?: string | undefined; query: string }>()
defineEmits<{ open: [] }>()
const { t } = useI18n()
const words = useWords()
const document = computed(() => props.hit.document)
const sheets = computed(() => (document.value.paper === null ? [] : sheetsOf(document.value.paper)))
const pages = computed(() => (document.value.file?.type.startsWith('image/') ? [{ src: document.value.file.url, alt: document.value.title }] : sheets.value.length))
const file = computed(() => document.value.file && { name: document.value.file.name, type: document.value.file.type, size: document.value.size, href: document.value.file.url })
const about = computed(() => [document.value.path, document.value.date && words.value.day(document.value.date)].filter(Boolean).join(', '))

const link = useMarkLink()
const marks = computed((): PageMark[] => props.hit.passages.map(({ block, text }) => ({ id: block, label: text, quiet: true })))
watch(() => [document.value.id, props.block], async () => {
  await nextTick()
  if (props.block === undefined) link.lit.value = undefined
  else link.show(props.block)
}, { immediate: true, flush: 'post' })
</script>

<template>
  <PaneHead :title="document.title" :subtitle="about"><template #actions><Button @click="$emit('open')">{{ t('documents.search.open') }}</Button></template></PaneHead>
  <PageViewer class="pages" main thumbnails="menu" :title="t('documents.parts.pages', { title: document.title })" :doc="`${document.id}/${document.version}`" :pages="pages" :marks="marks" :link="link" :found="wordsOf(query)" :file="file ?? undefined">
    <template v-if="sheets.length > 0" #page="{ number }"><Sheet v-if="sheets[number - 1]" :sheet="sheets[number - 1]!" /></template>
  </PageViewer>
</template>

<style scoped>
.pages { flex: 1; min-block-size: 0; }
</style>
