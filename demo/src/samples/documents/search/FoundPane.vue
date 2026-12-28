<script setup lang="ts">
// The page a passage stands on, with the words marked wherever they are in the document and a ring round
// the passage one is at.
import { computed, nextTick, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { useMarkLink, type PageMark } from '../../../../../ui/blocks/PageViewer/pages'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import DocumentPages from '../parts/DocumentPages.vue'
import { wordsOf } from '../rules/search'
import { useWords } from '../words'
import type { SearchHit } from '../world'

const props = defineProps<{ hit: SearchHit; /** The passage. */ block?: string | undefined; query: string }>()
defineEmits<{ open: [] }>()
const { t } = useI18n()
const words = useWords()
const document = computed(() => props.hit.document)
const version = computed(() => { const { id, version: number, paper, file, size } = document.value; return { id: `${id}/${number}`, paper, size, ...(file && { file }) } })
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
  <DocumentPages class="pages" main thumbnails="menu" :title="document.title" :version="version" :marks="marks" :link="link" :found="wordsOf(query)" />
</template>

<style scoped>
.pages { flex: 1; min-block-size: 0; }
</style>
