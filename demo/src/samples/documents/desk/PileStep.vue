<script setup lang="ts">
// The pile where it has no room of its own: where one stands in it, one on, one back, and all of it
// behind the name.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Popover from '../../../../../ui/Popover/Popover.vue'
import type { DeskItem } from '../world'
import DeskQueue from './DeskQueue.vue'

defineProps<{ items: readonly DeskItem[]; current: DeskItem; position: number }>()
defineEmits<{ step: [by: 1 | -1] }>()
const { t } = useI18n()
const open = ref(false)
</script>

<template>
  <div class="step">
    <Button variant="ghost" size="sm" :label="t('documents.desk.previous')" :disabled="position <= 1" @click="$emit('step', -1)"><template #icon><Icon name="chevron-left" /></template></Button>
    <Popover v-model="open" :label="t('documents.desk.waiting')" autofocus>
      <template #trigger="{ expanded, toggle }"><Button v-bind="expanded" variant="ghost" size="sm" :aria-label="t('documents.desk.choose', { title: t('documents.desk.position', { n: position, all: items.length }) })" @click="toggle">{{ t('documents.desk.position', { n: position, all: items.length }) }}<Icon name="chevron-down" /></Button></template>
      <DeskQueue class="pile" :items="items" :current="current.document.id" @choose="open = false" />
    </Popover>
    <Button variant="ghost" size="sm" :label="t('documents.desk.next')" :disabled="position >= items.length" @click="$emit('step', 1)"><template #icon><Icon name="chevron-right" /></template></Button>
  </div>
</template>

<style scoped>
.step { display: flex; align-items: center; font-variant-numeric: tabular-nums; }
.pile { inline-size: min(20rem, 90vw); padding: var(--ui-space-3) var(--ui-space-2); }
</style>
