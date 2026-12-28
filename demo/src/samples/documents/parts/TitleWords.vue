<script setup lang="ts">
// The name of a document, whose numbers break into two lines nowhere: "RE-27-0118", "2027-01".
defineProps<{ title: string }>()
</script>

<template><template v-for="(word, index) in title.split(' ')" :key="index">{{ index > 0 ? ' ' : '' }}<span class="word">{{ word }}</span></template></template>

<style scoped>
.word { display: inline-block; max-inline-size: 100%; }
</style>
