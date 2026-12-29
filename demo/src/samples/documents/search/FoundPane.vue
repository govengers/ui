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
import { wordsOf, type Passage } from '../rules/search'
import { useWords } from '../words'
import type { SearchHit } from '../world'
import { idOf, placeOf } from './excerpt'

const props = defineProps<{ hit: SearchHit; passage?: Passage | undefined; query: string; /** A phone: a line of a printed page is wider than it is. */ narrow?: boolean | undefined }>()
const emit = defineEmits<{ open: []; /** A passage was pressed on the page (`idOf`). */ pick: [id: string] }>()
const { t } = useI18n()
const words = useWords()
const document = computed(() => props.hit.document)
/** What a passage says stands in the current version or in the one that counts: that one is shown. */
const number = computed(() => props.passage?.version ?? document.value.version)
const version = computed(() => { const { paper, file, size } = number.value === document.value.version ? document.value : props.hit.agreed!; return { id: `${document.value.id}/${number.value}`, paper, file, size } })
/** Why it matters which one is read, and the way to the other. */
const force = computed(() => { const { inForce, version: now } = document.value; const { find, block } = placeOf(props.passage, props.query); return inForce === null ? undefined : { version: inForce, leads: number.value === inForce ? now : inForce, place: { find, block } } })
const about = computed(() => [document.value.path, document.value.date && words.value.day(document.value.date)].filter(Boolean).join(', '))

// There the words are read as text, and the page is one press away.
const asText = ref(props.narrow)
const link = useMarkLink()
const here = computed(() => props.hit.passages.filter(({ version: other = document.value.version }) => other === number.value))
const marks = computed((): PageMark[] => here.value.map(({ block, text }) => ({ id: block, label: text, quiet: true })))
watch(() => [version.value.id, props.passage?.block], async () => {
  await nextTick()
  if (props.passage === undefined) link.lit.value = undefined
  else link.show(props.passage.block)
}, { immediate: true, flush: 'post' })
</script>

<template>
  <PaneHead :title="document.title" :subtitle="about"><template #actions><Button @click="$emit('open')">{{ t('documents.search.open') }}</Button></template></PaneHead>
  <!-- Whoever quotes what stands here has to know which one counts. -->
  <p v-if="force" class="force"><InForce :document="document" v-bind="force" /></p>
  <DocumentPages v-model:as-text="asText" class="pages" main thumbnails="menu" :title="document.title" :version="version" :marks="marks" :link="link" :found="wordsOf(query)" @mark="(at) => emit('pick', idOf(hit, here.find(({ block }) => block === at)!))" />
</template>

<style scoped>
.pages { flex: 1; min-block-size: 0; }
.force { flex: none; margin: 0; padding: var(--ui-space-2) var(--ui-page-p); border-block-end: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
</style>
