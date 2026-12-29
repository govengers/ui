<script lang="ts">
import { useSample } from '../sample'
import { recipes } from './recipes'

const { pages, ready } = recipes({
  Dashboard: () => import('../../../../pages/Dashboard/Dashboard.vue'),
  FigureDashboard: () => import('../../../../pages/FigureDashboard/FigureDashboard.vue'),
  WatchDashboard: () => import('../../../../pages/WatchDashboard/WatchDashboard.vue'),
  MosaicDashboard: () => import('../../../../pages/MosaicDashboard/MosaicDashboard.vue'),
})
</script>

<script setup lang="ts">
// The start page recipe that suits the look on screen.
defineOptions({ beforeRouteEnter: () => ready(useSample().look.value.dashboard) })
const { look } = useSample()
</script>

<template>
  <component :is="pages[look.dashboard]" :arrange="look.arrange" :pictures="look.pictures" />
</template>
