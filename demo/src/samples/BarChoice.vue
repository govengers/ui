<script setup lang="ts">
// One button of the bar with what it sets in a panel under it. The panel stays open while the
// person tries one value after the other: the application behind it changes with every one.
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import Button from '../../../ui/Button/Button.vue'
import Icon from '../../../ui/Icon/Icon.vue'
import Popover from '../../../ui/Popover/Popover.vue'

defineProps<{
  /** What the button sets, the name of the panel. */
  label: string
  /** The value to show beside it when it is worth a reminder. */
  value?: string | undefined
}>()
const popover = useTemplateRef('popover')
// A press inside the frame belongs to the other document: here only the focus tells of it.
const close = (): void => popover.value?.close()
onMounted(() => window.addEventListener('blur', close))
onBeforeUnmount(() => window.removeEventListener('blur', close))
</script>

<template>
  <Popover ref="popover" align="end" :label="label" autofocus>
    <template #trigger="{ toggle, expanded }">
      <Button size="sm" variant="ghost" v-bind="expanded" @click="toggle"><span>{{ label }}<strong v-if="value">{{ value }}</strong></span><Icon name="chevron-down" size="sm" /></Button>
    </template>
    <div class="panel"><slot /></div>
  </Popover>
</template>

<style scoped>
.panel { display: grid; gap: var(--ui-space-4); min-width: 13rem; max-width: 20rem; padding: var(--ui-space-2) var(--ui-space-4) var(--ui-space-3); }
strong { margin-inline-start: 0.5ch; color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
</style>
