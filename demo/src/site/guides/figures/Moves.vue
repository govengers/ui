<script setup lang="ts">
import { look } from '../../appearance'
import MotionBoard from '../MotionBoard.vue'
import { tokensOf } from '../presets'
</script>

<template><MotionBoard :key="look" :tokens="tokensOf(look)" /></template>
