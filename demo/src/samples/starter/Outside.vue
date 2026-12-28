<script setup lang="ts">
// What stands outside the application, where nobody is signed in: a page of words under the company's name.
import Page from '../../../../ui/Page/Page.vue'
import { companyName } from './session'

defineProps<{ page: string }>()
</script>

<template>
  <main class="outside">
    <Page class="outside__page" :data-page="page">
      <div class="outside__name ui-display">{{ companyName }}</div>
      <slot />
    </Page>
  </main>
</template>

<style scoped>
.outside { min-height: 100dvh; background: var(--ui-bg); color: var(--ui-ink); }
.outside > .ui-page.outside__page { max-width: calc(var(--ui-measure) + 2 * var(--ui-page-p)); padding-block: clamp(var(--ui-space-6), 14vh, var(--ui-space-16)); }
.outside__name { font-size: var(--ui-text-lg); }
</style>
