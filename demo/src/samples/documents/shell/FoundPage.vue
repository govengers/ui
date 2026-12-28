<script setup lang="ts">
// What the palette found, as the page it stands on, with the place marked.
import { computed } from 'vue'
import PageThumb from '../parts/PageThumb.vue'
import type { SearchHit } from '../world'

const props = defineProps<{ hit: SearchHit }>()
const page = computed(() => props.hit.passages[0]?.page ?? 1)
const marked = computed(() => props.hit.passages.filter((passage) => passage.page === page.value).map(({ block }) => block))
</script>

<template>
  <PageThumb :document="hit.document" :page="page" :marked="marked" />
</template>
