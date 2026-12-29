<script setup lang="ts">
// What the palette found, as the page it stands on, with the words marked as the search marks them.
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { find } from '../../../../../ui/blocks/PageViewer/find'
import type { Box } from '../../../../../ui/blocks/PageViewer/pages'
import PageThumb from '../parts/PageThumb.vue'
import { wordsOf } from '../rules/search'
import type { SearchHit } from '../world'

const props = defineProps<{ hit: SearchHit; /** What was typed. */ query: string }>()
const page = computed(() => props.hit.passages[0]?.page ?? 1)

const sheet = useTemplateRef<HTMLElement>('sheet')
const marks = ref<Box[]>([])
function mark(): void {
  marks.value = wordsOf(props.query).flatMap((word) => find([sheet.value], word, true)).flatMap(({ boxes }) => boxes)
}
onMounted(mark)
watch([() => props.hit.document.id, page, () => props.query], mark, { flush: 'post' })
const share = (part: number): string => `${part * 100}%`
</script>

<template>
  <div ref="sheet" class="found">
    <PageThumb :document="hit.document" :page="page" />
    <span v-for="({ x, y, width, height }, index) in marks" :key="index" class="mark" aria-hidden="true" :style="{ insetInlineStart: share(x), insetBlockStart: share(y), inlineSize: share(width), blockSize: share(height) }" />
  </div>
</template>

<style scoped>
.found { position: relative; direction: ltr; }
.mark { position: absolute; border-radius: 2px; background: var(--ui-paper-mark); mix-blend-mode: multiply; }
</style>
