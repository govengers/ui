<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { pieces } from 'virtual:catalog'
import { demos } from './demos'

const props = defineProps<{ group: string; name: string }>()
const demo = computed(() => demos.find(item => item.group === props.group && item.name === props.name))
const view = computed(() => (demo.value ? defineAsyncComponent(demo.value.load) : null))
const piece = computed(() => pieces.find(each => each.to === `/${props.group}/${props.name}`))
</script>

<template>
  <article class="demo" :data-demo="name">
    <header class="head">
      <h1>{{ name }}</h1>
      <p v-if="piece">{{ piece.line }}. <a :href="`https://github.com/govengers/ui/blob/main${demo ? `/${demo.card}` : `${piece.to}.md`}`">Read its card</a></p>
    </header>
    <component :is="view" v-if="view" :key="name" />
  </article>
</template>

<style scoped>
.head { margin-bottom: var(--ui-space-6); }
h1 { font-size: var(--ui-text-2xl); }
.head p { margin-block-start: var(--ui-space-1); color: var(--ui-muted); }
.demo > :deep(section) { margin-bottom: var(--ui-space-8); }
.demo > :deep(section > h2) { font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); margin-bottom: var(--ui-space-3); }
</style>
