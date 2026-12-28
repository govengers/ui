<script setup lang="ts">
// A page in small, the first one for a row: the same page as in the pane, so a sender is known by the look
// of the paper. A file without a page shows its kind.
import { computed } from 'vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { sheetsOf } from '../papers'
import Sheet from '../sheets/Sheet.vue'
import type { ShownDocument } from '../world'

const props = defineProps<{ document: Pick<ShownDocument, 'paper' | 'file' | 'state'>; /** From 1. */ page?: number; marked?: readonly string[] }>()
const sheet = computed(() => (props.document.paper === null ? undefined : sheetsOf(props.document.paper)[(props.page ?? 1) - 1]))
const picture = computed(() => (props.document.file?.type.startsWith('image/') ? props.document.file.url : undefined))
</script>

<template>
  <span class="thumb" aria-hidden="true" inert>
    <Sheet v-if="sheet" :sheet="sheet" :marked="marked" />
    <Skeleton v-else-if="document.state === 'reading'" shape="rect" height="100%" />
    <img v-else-if="picture" :src="picture" alt="">
    <span v-else class="kind"><Icon name="file-text" /></span>
  </span>
</template>

<style scoped>
/* Like the page in PageViewer it stays a printed page, in forced colours too. */
.thumb { display: block; overflow: hidden; aspect-ratio: 210 / 297; forced-color-adjust: none; color: var(--ui-on-paper); background: var(--ui-paper); box-shadow: 0 0 0 1px var(--ui-paper-line); user-select: none; }
img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: top; }
.kind { display: grid; place-items: center; block-size: 100%; color: var(--ui-on-paper); }
</style>
