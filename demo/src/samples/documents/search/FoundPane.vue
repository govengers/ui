<script setup lang="ts">
// The page a passage stands on, with the words marked wherever they are in the document and a ring round
// the passage one is at.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { useMarkLink, type PageMark } from '../../../../../ui/blocks/PageViewer/pages'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import InForce from '../document/InForce.vue'
import DocumentPages from '../parts/DocumentPages.vue'
import { wordsOf } from '../rules/search'
import { useWords } from '../words'
import type { SearchHit } from '../world'

const props = defineProps<{ hit: SearchHit; /** The passage. */ block?: string | undefined; query: string; /** A phone: a line of a printed page is wider than it is. */ narrow?: boolean | undefined }>()
const emit = defineEmits<{ open: []; /** `DOC-0412/4.1`: a passage was pressed on the page. */ pick: [id: string] }>()
const { t } = useI18n()
const words = useWords()
const document = computed(() => props.hit.document)
const version = computed(() => { const { id, version: number, paper, file, size } = document.value; return { id: `${id}/${number}`, paper, file, size } })
const about = computed(() => [document.value.path, document.value.date && words.value.day(document.value.date)].filter(Boolean).join(', '))

// There the words are read as text, and the page is one press away.
const asText = ref(props.narrow)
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
  <!-- What stands here is asked for and not agreed: whoever quotes it has to know which one counts. -->
  <p v-if="document.inForce !== null" class="force"><InForce :document="document" :version="document.inForce" :place="{ find: query, block }" /></p>
  <DocumentPages v-model:as-text="asText" class="pages" main thumbnails="menu" :title="document.title" :version="version" :marks="marks" :link="link" :found="wordsOf(query)" @mark="(at) => emit('pick', `${document.id}/${at}`)" />
</template>

<style scoped>
.pages { flex: 1; min-block-size: 0; }
.force { flex: none; margin: 0; padding: var(--ui-space-2) var(--ui-page-p); border-block-end: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
</style>
