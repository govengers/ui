<script setup lang="ts">
import { pieces } from 'virtual:catalog'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import Button from '../../../../ui/Button/Button.vue'
import { looks } from '../appearance'
import { startPrompt } from '../files/prompts'

const pages = pieces.filter((piece) => piece.group === 'Pages').length
const components = pieces.filter((piece) => !['Pages', 'Patterns', 'Modules'].includes(piece.group)).length
</script>

<template>
  <header class="head">
    <div>
      <h1>Vue components you copy into your project</h1>
      <p>{{ components }} components and {{ pages }} whole pages for business applications, in {{ looks.length }} looks. No package to install: the files are yours.</p>
    </div>
    <div class="actions">
      <Button variant="primary" to="/looks">Choose a look</Button>
      <CopyButton :value="startPrompt()" label="Copy the prompt for your agent" size="md" variant="secondary" />
    </div>
  </header>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: var(--ui-space-4) var(--ui-space-8); }
h1 { font-size: var(--ui-text-2xl); }
p { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); }
.actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
