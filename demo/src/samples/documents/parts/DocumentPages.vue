<script setup lang="ts">
// The pages of one version of a document in the PageViewer: drawn from their data, a photo as it is, a
// PDF in the browser's own reader, and of everything else the file. `marks` are the ids of blocks.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PageViewer from '../../../../../ui/blocks/PageViewer/PageViewer.vue'
import type { MarkLink, PageInfo, PageMark } from '../../../../../ui/blocks/PageViewer/pages'
import { a4 } from '../../../../../ui/blocks/PageViewer/pages'
import type { Scale } from '../../../../../ui/zoom'
import { sheetsOf, textOf } from '../papers'
import Sheet from '../sheets/Sheet.vue'
import PageText from './PageText.vue'
import type { Note, Version } from '../model/types'

/** Where on the page a note is put, and at which block. */
type NotePlace = Pick<Note, 'page' | 'x' | 'y' | 'block'>
const props = withDefaults(defineProps<{
  title: string
  version?: (Pick<Version, 'id' | 'paper' | 'size'> & { file?: Version['file'] | null }) | undefined
  marks?: readonly PageMark[] | undefined
  link?: MarkLink | undefined
  /** Nothing on it could be read, as on a dim photo: there is no text of it either. */
  unread?: boolean | undefined
  /** Little room beside `start`: nobody looks for words there. */
  slim?: boolean | undefined
  /** The page around it is about this document: its keys work everywhere. */
  main?: boolean | undefined
  loading?: boolean | undefined
  /** Words that led here. */
  found?: readonly string[] | undefined
  /** The block they were found in. */
  from?: string | undefined
  thumbnails?: 'auto' | 'menu' | undefined
  /** Whoever reads it may have the file, too: not behind a link that is to read only. */
  keep?: boolean | undefined
}>(), { keep: true })
const placing = defineModel<boolean>('placing', { default: false })
const query = defineModel<string>('query', { default: '' })
const page = defineModel<number>('page', { default: 1 })
const zoom = defineModel<Scale>('zoom', { default: 'auto' })
const asText = defineModel<boolean>('asText', { default: false })
const emit = defineEmits<{ mark: [id: string]; place: [at: NotePlace] }>()
const slots = defineSlots<{ start?: () => unknown; lead?: () => unknown; tools?: () => unknown }>()
const { t } = useI18n()

const file = computed(() => props.version?.file)
const sheets = computed(() => (props.version?.paper ? sheetsOf(props.version.paper) : []))
const text = computed(() => (props.version?.paper ? textOf(props.version.paper) : []))
const pdf = computed(() => (file.value?.type === 'application/pdf' && navigator.pdfViewerEnabled ? file.value.url : undefined))
/** As wide as paper, and as high as the photo then is. */
const photo = ref<PageInfo>()
watch(file, (now) => {
  photo.value = undefined
  if (!now?.type.startsWith('image/')) return
  const picture = Object.assign(new Image(), { src: now.url })
  photo.value = { src: now.url, alt: props.title }
  picture.onload = () => { if (file.value === now) photo.value = { src: now.url, alt: props.title, width: a4.width, height: (a4.width * picture.naturalHeight) / picture.naturalWidth } }
}, { immediate: true })
const pages = computed((): number | PageInfo[] => (photo.value ? [photo.value] : sheets.value.length))

const viewer = useTemplateRef<{ $el: HTMLElement }>('viewer')
/** The block a point belongs to: the smallest one it lies in, else the nearest one above or below it. */
function place({ page, x, y }: { page: number; x: number; y: number }): void {
  const sheet = viewer.value?.$el.querySelectorAll('.ui-page-sheet')[page - 1]
  const at = (sheet?.getBoundingClientRect().top ?? 0) + y * (sheet?.getBoundingClientRect().height ?? 0)
  const near = [...sheet?.querySelectorAll<HTMLElement>('[data-mark]') ?? []].map((block) => {
    const { top, bottom, height } = block.getBoundingClientRect()
    return { id: block.dataset['mark']!, away: Math.max(top - at, at - bottom, 0), height }
  }).sort((one, other) => one.away - other.away || one.height - other.height)[0]
  emit('place', { page, x, y, block: near?.id ?? 'page' })
}
</script>

<template>
  <div v-if="pdf" class="reader">
    <div v-if="slots.start || slots.lead || slots.tools" class="lead"><slot name="start" /><slot name="lead" /><slot name="tools" /></div>
    <iframe :src="pdf" :title="t('documents.parts.pages', { title })" />
  </div>
  <PageViewer
    v-else ref="viewer" v-model:placing="placing" v-model:query="query" v-model:page="page" v-model:zoom="zoom" v-model:as-text="asText" :title="t('documents.parts.pages', { title })" :doc="version?.id" :pages="loading ? 1 : pages" :marks="marks" :link="link" :main="main" :loading="loading" :found="found" :from="from" :thumbnails="thumbnails"
    :searchable="sheets.length > 0 && !unread && !slim" :file="file ? { name: file.name, type: file.type, size: version!.size, ...(keep ? { href: file.url } : {}) } : undefined" @mark="(id) => emit('mark', id)" @place="place"
  >
    <template v-if="slots.start" #start><slot name="start" /></template>
    <template v-if="slots.lead" #lead><slot name="lead" /></template>
    <template v-if="sheets.length > 0" #page="{ number }"><Sheet v-if="sheets[number - 1]" :sheet="sheets[number - 1]!" /></template>
    <template v-if="sheets.length > 0 && !unread" #text><PageText :blocks="text" /></template>
    <template v-if="slots.tools" #tools><slot name="tools" /></template>
  </PageViewer>
</template>

<style scoped>
.reader { display: flex; flex-direction: column; block-size: 100%; background: var(--ui-sunk); }
.lead { padding: var(--ui-space-2) var(--ui-space-3); border-block-end: 1px solid var(--ui-border); background: var(--ui-surface); }
iframe { flex: 1; min-block-size: 0; border: 0; }
</style>
