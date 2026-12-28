<script setup lang="ts">
// The foot of a business letter: register, managing directors, tax number, bank.
import { computed } from 'vue'
import { company } from '../model/people'
import { partnerOf } from '../model/partners'
import type { Id } from '../model/types'

const props = defineProps<{ from: Id; page?: number; pages?: number }>()
const sender = computed(() => (props.from === company.id ? company : partnerOf(props.from)))
</script>

<template>
  <footer class="foot small">
    <p>{{ sender.register }}</p>
    <p v-if="sender.bank">{{ sender.bank.name }}<br>IBAN {{ sender.bank.iban }}</p>
    <p v-if="pages && pages > 1" class="page">Page {{ page }} of {{ pages }}</p>
  </footer>
</template>

<style scoped>
.foot { margin-block-start: auto; margin-inline: calc(25 * var(--mm)) calc(20 * var(--mm)); padding-block: calc(2.5 * var(--mm)) calc(9 * var(--mm)); display: flex; justify-content: space-between; gap: calc(8 * var(--mm)); border-block-start: calc(.5 * var(--pt)) solid var(--sheet-ink); color: color-mix(in srgb, var(--ui-on-paper) 78%, var(--ui-paper)); font-size: calc(6.8 * var(--pt)); }
.foot p:first-child { max-inline-size: calc(92 * var(--mm)); text-wrap: balance; }
.page { white-space: nowrap; }
</style>
