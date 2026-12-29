<script setup lang="ts">
import { computed, ref } from 'vue'
import { useFit, widthOf } from './fit'
import Button from './Button/Button.vue'
import Menu from './Menu/Menu.vue'

const orders: Record<string, number> = { 'All orders': 148, 'Waiting for approval': 6, 'Due this week': 31, Overdue: 4, 'Without an owner': 2, Express: 17, Returned: 9, Archived: 1204 }
const views = Object.keys(orders)
const view = ref('All orders')
const row = ref<HTMLElement | null>(null)
const count = useFit(row, box => ({
  widths: [...box.querySelectorAll('[data-fit="view"]')].map(widthOf),
  room: box.clientWidth,
  gap: parseFloat(getComputedStyle(box).columnGap) || 0,
  more: widthOf(box.querySelector('[data-fit="more"]')!),
}))
const rest = computed(() => views.slice(count.value).map(label => ({ label, run: () => { view.value = label } })))
</script>

<template>
  <section>
    <h2>Saved views in one row, whatever the width: drag the corner</h2>
    <div class="box">
      <div ref="row" class="row">
        <span v-for="(name, index) in views" :key="name" data-fit="view" :class="{ away: index >= count }">
          <Button :variant="view === name ? 'secondary' : 'ghost'" size="sm" :aria-pressed="view === name" @click="view = name">{{ name }}</Button>
        </span>
        <span data-fit="more" :class="{ away: rest.length === 0 }">
          <Menu :items="rest" align="end">
            <template #trigger="{ toggle, expanded }"><Button variant="ghost" size="sm" v-bind="expanded" @click="toggle">{{ rest.length }} more</Button></template>
          </Menu>
        </span>
      </div>
      <p>{{ orders[view] }} orders</p>
    </div>
  </section>
</template>

<style scoped>
.box { width: min(100%, 44rem); min-width: 14rem; height: 20rem; padding: var(--ui-space-3); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); resize: horizontal; overflow: auto; }
.row { position: relative; display: flex; gap: var(--ui-space-1); padding-block-end: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.row > span { flex: none; }
.away { position: absolute; width: max-content; visibility: hidden; }
.box p { margin: 0; padding: var(--ui-space-6) var(--ui-space-3); color: var(--ui-muted); }
</style>
