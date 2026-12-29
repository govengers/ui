<script setup lang="ts">
// What a file looks like, small: the photograph, the first page, the first rows. Where there is nothing
// to see its type stands on a sheet. It is only looked at; what surrounds it is pressed.
import { computed } from 'vue'
import FileSheet from '../../../../../ui/FileTile/FileSheet.vue'
import PagePaper from '../../../../../ui/blocks/PageViewer/PagePaper.vue'
import { drawnOf, pictureOf, pixelsOf, rowsOf } from '../pictures'
import type { FileItem } from '../types'
import FileRows from './FileRows.vue'

const props = defineProps<{ file: FileItem; /** Cut to the proportions of its box, for a row or a grid of tiles. */ fills?: boolean }>()
const drawn = computed(() => drawnOf(props.file.id))
const rows = computed(() => rowsOf(props.file.id))
</script>

<template>
  <img v-if="pictureOf(file.id)" class="photo" :data-fills="fills || undefined" :src="pictureOf(file.id)" :alt="fills ? '' : file.shows ?? file.name" v-bind="pixelsOf(file.id)" loading="lazy" decoding="async" draggable="false">
  <span v-else-if="drawn" class="page" :data-fills="fills || undefined" :data-upright="(drawn.paper.height ?? 0) > (drawn.paper.width ?? 0) || undefined"><PagePaper thumb :page="drawn.paper"><component :is="drawn.component" v-bind="drawn.props" /></PagePaper></span>
  <FileRows v-else-if="rows && !fills" :rows="rows" />
  <span v-else class="sheet" :data-fills="fills || undefined"><FileSheet :name="file.name" /></span>
</template>

<style scoped>
.photo { display: block; width: 100%; height: auto; }
.photo[data-fills] { height: 100%; object-fit: cover; }
/* A page is written from its own edge, also inside a button. */
.page { display: block; text-align: start; }
:is(.page, .sheet)[data-fills] { container-type: size; display: grid; place-items: center; width: 100%; height: 100%; overflow: clip; }
/* An upright page stands whole in the box, with its edge and nothing beside it; one on its side fills it. */
.page[data-fills][data-upright] > * { inline-size: auto; block-size: calc(100cqb - 2px); }
.sheet:not([data-fills]) { display: grid; place-items: center; padding-block: var(--ui-space-8); }
.sheet[data-fills] > * { inline-size: auto; block-size: calc(100cqb - 2px); font-size: 25cqb; }
</style>
