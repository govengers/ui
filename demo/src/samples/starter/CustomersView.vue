<script setup lang="ts">
// The list recipe that suits the look on screen: a table, or a directory of faces.
import { computed, defineAsyncComponent } from 'vue'
import { useSample } from '../sample'

const pages = {
  ListPage: defineAsyncComponent(() => import('../../../../pages/ListPage/ListPage.vue')),
  Directory: defineAsyncComponent(() => import('../../../../pages/Directory/Directory.vue')),
}
const { look } = useSample()
const page = computed(() => pages[look.value.list])
</script>

<template>
  <component :is="page" />
</template>
