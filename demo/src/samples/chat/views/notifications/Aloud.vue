<script setup lang="ts">
// One part of the settings read out loud; tinted for a moment when a choice has changed it.
import { useChanged } from '../../../../../../ui/changed'

const props = defineProps<{ text: string }>()
const { changed } = useChanged(() => props.text)
</script>

<template><span :class="{ 'ui-changed': changed }">{{ text }}</span></template>
