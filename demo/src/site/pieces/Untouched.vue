<script setup lang="ts">
// Around something that runs in the page itself: until somebody is at work in it, it takes no focus and
// does not move the page (quiet.ts).
import { ref } from 'vue'
import './quiet'

const touched = ref(false)
function touch(): void { touched.value = true }
</script>

<template>
  <div :data-untouched="!touched || undefined" @pointerdown.capture="touch" @keydown.capture="touch" @focusin.capture="touch"><slot /></div>
</template>
