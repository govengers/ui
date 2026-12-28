<script setup lang="ts">
// The list recipe that suits the look on screen: a table, or a directory of faces. A guide about one of
// them asks for it by name, whatever look it stands in.
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useSample } from '../sample'

const pages = {
  ListPage: defineAsyncComponent(() => import('../../../../pages/ListPage/ListPage.vue')),
  Directory: defineAsyncComponent(() => import('../../../../pages/Directory/Directory.vue')),
}
const { look } = useSample()
const route = useRoute()
const page = computed(() => pages[route.query['recipe'] === 'ListPage' ? 'ListPage' : look.value.list])
</script>

<template>
  <component :is="page" />
</template>
