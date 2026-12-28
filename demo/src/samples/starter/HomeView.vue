<script setup lang="ts">
// The start page recipe that suits the look on screen.
import { computed, defineAsyncComponent } from 'vue'
import { useSample } from '../sample'

const pages = {
  Dashboard: defineAsyncComponent(() => import('../../../../pages/Dashboard/Dashboard.vue')),
  FigureDashboard: defineAsyncComponent(() => import('../../../../pages/FigureDashboard/FigureDashboard.vue')),
  WatchDashboard: defineAsyncComponent(() => import('../../../../pages/WatchDashboard/WatchDashboard.vue')),
  MosaicDashboard: defineAsyncComponent(() => import('../../../../pages/MosaicDashboard/MosaicDashboard.vue')),
}
const { look } = useSample()
const page = computed(() => pages[look.value.dashboard])
</script>

<template>
  <component :is="page" :arrange="look.arrange" :pictures="look.pictures" />
</template>
