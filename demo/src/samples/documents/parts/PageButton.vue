<script setup lang="ts">
// The first page beside what is said about a document; a press opens it to be read, or leads `to` where it is.
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { ShownDocument } from '../world'
import PageThumb from './PageThumb.vue'

defineProps<{ page: Pick<ShownDocument, 'paper' | 'file' | 'state'>; /** What the press does: "Read it". */ label: string; to?: RouteLocationRaw | undefined }>()
defineEmits<{ click: [] }>()
</script>

<template>
  <component :is="to ? RouterLink : 'button'" class="page" v-bind="to ? { to } : { type: 'button' }" @click="$emit('click')"><PageThumb :document="page" /><span class="label"><Icon :name="to ? 'eye' : 'zoom-in'" size="sm" />{{ label }}</span></component>
</template>

<style scoped>
.page { display: grid; gap: var(--ui-space-1); inline-size: 100%; padding: 0; border: 0; background: none; color: var(--ui-ink-2); font: inherit; font-size: var(--ui-text-sm); text-align: start; text-decoration: none; }
button.page { cursor: zoom-in; }
.page > :first-child { box-shadow: 0 0 0 1px var(--ui-paper-line), var(--ui-shadow-md); }
.label { display: flex; align-items: center; gap: var(--ui-space-1); min-block-size: calc(var(--ui-control-h) * 0.75); border-radius: var(--ui-radius-control); }
@media (hover: hover) { .page:hover .label { color: var(--ui-ink); text-decoration: underline; } }
.page:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 0.1875rem; }
</style>
