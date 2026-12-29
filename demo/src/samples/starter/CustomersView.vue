<script lang="ts">
import { computed } from 'vue'
import { useRoute, type RouteLocationNormalized } from 'vue-router'
import { useSample } from '../sample'
import { recipes } from './recipes'

const { pages, ready } = recipes({
  ListPage: () => import('../../../../pages/ListPage/ListPage.vue'),
  Directory: () => import('../../../../pages/Directory/Directory.vue'),
})
const named = ({ query }: Pick<RouteLocationNormalized, 'query'>): keyof typeof pages => (query['recipe'] === 'ListPage' ? 'ListPage' : useSample().look.value.list)
</script>

<script setup lang="ts">
// The list recipe that suits the look on screen: a table, or a directory of faces. A guide about one of
// them asks for it by name, whatever look it stands in.
defineOptions({ beforeRouteEnter: (to) => ready(named(to)) })
const route = useRoute()
const page = computed(() => pages[named(route)])
</script>

<template>
  <component :is="page" />
</template>
