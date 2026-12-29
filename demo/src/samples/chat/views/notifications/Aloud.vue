<script setup lang="ts">
// One part of the settings read out loud; tinted for a moment when a choice has changed it.
import { computed } from 'vue'
import { useChanged } from '../../../../../../ui/changed'

const props = defineProps<{ text: string }>()
const { changed } = useChanged(() => props.text)
/** Every second one is the name of a channel, which stays whole at the end of a line. */
const parts = computed(() => props.text.split(/(#[\w-]+)/))
</script>

<template><span :class="{ 'ui-changed': changed }"><template v-for="(part, index) in parts" :key="index"><span v-if="index % 2" class="name">{{ part }}</span><template v-else>{{ part }}</template></template></span></template>

<style scoped>
.name { display: inline-block; max-width: 100%; }
</style>
