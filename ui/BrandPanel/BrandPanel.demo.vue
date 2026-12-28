<script setup lang="ts">
import BrandPanel from './BrandPanel.vue'

const patterns = ['ruled', 'stripes', 'contours', 'seeds', 'none'] as const
</script>

<template>
  <section>
    <h2>Patterns</h2>
    <div class="grid">
      <div v-for="pattern in patterns" :key="pattern" class="box"><BrandPanel :pattern="pattern"><h3>{{ pattern }}</h3></BrandPanel></div>
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: var(--ui-space-4); }
.box { height: 18rem; border-radius: var(--ui-radius-card); overflow: hidden; }
h3 { font-size: var(--ui-text-xl); }
</style>
