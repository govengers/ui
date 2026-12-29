<script setup lang="ts">
// The doings of one invoice in a row: as many as have room, the main one last, the rest in the menu.
import { ref } from 'vue'
import { useFit, widthOf } from '../../../../../../ui/fit'
import PageActions, { type PageAction } from '../../../../../../ui/PageHeader/PageActions.vue'

const props = defineProps<{ actions: readonly PageAction[] }>()
const row = ref<HTMLElement | null>(null)
const count = useFit(row, (box) => {
  const widths = (part: string): number[] => [...box.querySelectorAll(`[data-fit="${part}"]`)].map(widthOf)
  const gap = parseFloat(getComputedStyle(box.firstElementChild!).columnGap) || 0
  const [more = 0] = widths('more')
  // With something dangerous the menu is there in any case.
  const always = props.actions.some(({ danger }) => danger)
  const taken = [...widths('primary'), ...(always ? [more] : [])].reduce((all, width) => all + width + gap, 0)
  return { widths: widths('action'), room: box.clientWidth - taken, gap, more: always ? 0 : more }
})
</script>

<template>
  <div ref="row" class="doings"><PageActions :actions="actions" :count="count" /></div>
</template>

<style scoped>
/* Never wider for what is in it, or everything would always have room. */
.doings { flex: 1 1 100%; min-width: 0; contain: inline-size; display: flex; justify-content: var(--_doings, flex-end); }
</style>
