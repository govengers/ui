<script setup lang="ts">
// A signature in blue ink: a line of loops made from the name, so the same person always signs alike.
import { computed } from 'vue'
import { between } from '../papers/chance'

const props = defineProps<{ name: string }>()
const path = computed(() => {
  const r = (part: string, least: number, most: number): number => between(`${props.name}${part}`, least, most)
  const words = props.name.replace(/^Dr\. /, '').split(' ')
  const quick = r('quick', 0, 2) // 0 writes small and long, 2 hardly more than the capitals
  let line = `M8 ${r('start', 26, 34)}`
  words.forEach((word, index) => {
    const tall = r(`tall${index}`, 14 + quick * 4, 20 + quick * 4)
    // A capital: up in a loop, down below the line.
    line += ` c${r(`a${index}`, 2, 8)} -${tall} ${r(`b${index}`, 10, 16)} -${tall + 4} ${r(`c${index}`, 7, 11)} -${r(`d${index}`, 4, 9)} s-${r(`e${index}`, 6, 12)} ${tall} ${r(`f${index}`, 4, 9)} ${r(`g${index}`, 9, 13)}`
    // Then the hurried rest.
    const waves = quick === 2 ? r(`waves${index}`, 0, 2) : Math.min(7 - quick * 3, Math.ceil(word.length / (1 + quick)))
    for (let wave = 0; wave < waves; wave++) {
      const high = r(`h${index}${wave}`, 2, r(`up${index}${wave}`, 0, 3) === 0 ? 17 : 7)
      line += ` c${r(`i${index}${wave}`, 2, 4)} -${high} ${r(`j${index}${wave}`, 5, 8)} -${high} ${r(`k${index}${wave}`, 6, 9)} ${wave % 2 === 0 ? 1 : -1}`
    }
  })
  return r('back', 0, 2) === 0 ? `${line} c18 -4 12 12 -10 11 s-${r('n', 34, 60)} 2 -${r('o', 50, 80)} 3` : `${line} c14 ${r('l', 2, 6)} 26 -${r('m', 3, 9)} ${r('n', 30, 44)} -${r('o', 5, 11)}`
})
</script>

<template>
  <svg class="signature" viewBox="0 0 190 56" fill="none" aria-hidden="true"><path :d="path" /></svg>
</template>

<style scoped>
.signature { inline-size: calc(46 * var(--mm)); block-size: calc(13.5 * var(--mm)); stroke: #24387f; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
</style>
