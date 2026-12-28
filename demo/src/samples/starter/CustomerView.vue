<script setup lang="ts">
// A customer, with the picture of their place where the look has one on the start page and in the list, too.
import DetailPage from '../../../../pages/DetailPage/DetailPage.vue'
import { useSample } from '../sample'

defineProps<{ id: string }>()
const { look } = useSample()
</script>

<template>
  <DetailPage :id="id" :pictures="look.pictures === true" />
</template>
