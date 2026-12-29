<script setup lang="ts">
// What the palette found, as the page it stands on, with the words marked as the search marks them.
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { find } from '../../../../../ui/blocks/PageViewer/find'
import type { Box } from '../../../../../ui/blocks/PageViewer/pages'
import type { DocumentPlace } from '../document/address'
import PageThumb from '../parts/PageThumb.vue'
import { wordsOf } from '../rules/search'
import type { ShownDocument } from '../world'

const props = defineProps<{ document: ShownDocument; place: DocumentPlace; /** What was typed. */ query: string }>()
const page = computed(() => props.place.page ?? 1)

const sheet = useTemplateRef<HTMLElement>('sheet')
const marks = ref<Box[]>([])
/** Marks the words and brings the first of them into sight: the preview moves with no key. */
async function mark(): Promise<void> {
  marks.value = wordsOf(props.query).flatMap((word) => find([sheet.value], word, true)).flatMap(({ boxes }) => boxes)
  // The palette goes to the top for another row; this comes after it.
  await nextTick()
  const [view, block] = [sheet.value?.closest('.ui-command-palette__preview'), sheet.value?.querySelector(`[data-mark="${CSS.escape(props.place.block ?? '')}"]`)]
  if (!view || !block) return
  const [outer, inner] = [view.getBoundingClientRect(), block.getBoundingClientRect()]
  if (inner.bottom > outer.bottom - 24) view.scrollTop += inner.top - outer.top - outer.height / 3
}
onMounted(mark)
watch([() => props.document.id, () => props.place], mark, { flush: 'post' })
const share = (part: number): string => `${part * 100}%`
</script>

<template>
  <div ref="sheet" class="found">
    <PageThumb :document="document" :page="page" />
    <span v-for="({ x, y, width, height }, index) in marks" :key="index" class="mark" aria-hidden="true" :style="{ insetInlineStart: share(x), insetBlockStart: share(y), inlineSize: share(width), blockSize: share(height) }" />
  </div>
</template>

<style scoped>
.found { position: relative; direction: ltr; }
.mark { position: absolute; border-radius: 2px; background: var(--ui-paper-mark); mix-blend-mode: multiply; }
</style>
