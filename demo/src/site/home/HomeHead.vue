<script setup lang="ts">
import { pieces } from 'virtual:catalog'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import Button from '../../../../ui/Button/Button.vue'
import { look, looks, titleOf } from '../appearance'
import { phone } from '../screen'
import { prompt } from './prompt'

// On a phone the ways on stand below the application: that is what one came to see.

const pages = pieces.filter((piece) => piece.group === 'Pages').length
const components = pieces.filter((piece) => !['Pages', 'Patterns', 'Modules'].includes(piece.group)).length
</script>

<template>
  <header class="head" :data-phone="phone || undefined">
    <div>
      <h1>Vue components you copy into your project</h1>
      <p>{{ components }} components and {{ pages }} whole pages for business applications, in {{ looks.length }} looks. Vue 3, TypeScript and plain CSS. No package to install: the files are yours.</p>
    </div>
    <div class="actions">
      <Button variant="primary" to="/looks">Compare all {{ looks.length }} looks</Button>
      <CopyButton :value="prompt" :label="`Copy the prompt for ${titleOf(look)}`" size="md" variant="secondary" />
    </div>
  </header>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: var(--ui-space-4) var(--ui-space-8); }
.head > div:first-child { flex: 1 1 30rem; }
h1 { font-size: var(--ui-text-2xl); }
p { max-width: 48rem; margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); text-wrap: pretty; }
.actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.head[data-phone] { display: contents; }
.head[data-phone] .actions { order: 1; }
</style>
