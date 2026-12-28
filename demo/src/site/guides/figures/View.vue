<script setup lang="ts">
// A view of the running application inside a guide, to be used.
import { computed } from 'vue'
import { density, look, theme } from '../../appearance'
import type { Showing } from '../../../samples/sample'
import { phone } from '../../screen'
import LiveView from '../LiveView.vue'
import { groundOf } from '../presets'

const props = defineProps<{ path: string; title: string; show?: Showing; still?: boolean; tall?: boolean }>()
const ground = computed(() => groundOf(look.value))
</script>

<template>
  <LiveView class="view" :data-tall="props.tall || undefined" :look="look" :path="path" :theme="theme" :density="density" :width="phone ? 390 : 1040" grow :show="show ?? 'normal'" :title="still ? undefined : title" :ground="ground" />
</template>

<style scoped>
.view { height: 32rem; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: min(var(--ui-radius-card), 0.75rem); }
.view[data-tall] { height: 38rem; }
</style>
