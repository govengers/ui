<script setup lang="ts">
// The pile where it has no room of its own: where one stands in it, one on, one back, and all of it
// behind the number.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Popover from '../../../../../ui/Popover/Popover.vue'
import type { Id } from '../model/types'
import type { DeskItem } from '../world'
import DeskList from './DeskList.vue'

defineProps<{ items: readonly DeskItem[]; of: string; position: number }>()
defineEmits<{ step: [by: 1 | -1] }>()
const current = defineModel<Id | null>({ required: true })
const { t } = useI18n()
const open = ref(false)
</script>

<template>
  <div class="step">
    <Button variant="ghost" size="sm" :label="t('documents.desk.previous')" :disabled="position <= 1" @click="$emit('step', -1)"><template #icon><Icon name="chevron-left" /></template></Button>
    <Popover v-model="open" :label="t('documents.desk.waiting')" autofocus>
      <template #trigger="{ expanded, toggle }"><Button v-bind="expanded" variant="ghost" size="sm" :aria-label="t('documents.desk.choose', { title: t('documents.desk.position', { n: position, all: items.length }) })" @click="toggle">{{ t('documents.desk.position', { n: position, all: items.length }) }}<Icon name="chevron-down" /></Button></template>
      <DeskList v-model="current" class="pile" :items="items" :of="of" @open="open = false" />
    </Popover>
    <Button variant="ghost" size="sm" :label="t('documents.desk.next')" :disabled="position >= items.length" @click="$emit('step', 1)"><template #icon><Icon name="chevron-right" /></template></Button>
  </div>
</template>

<style scoped>
.step { display: flex; align-items: center; font-variant-numeric: tabular-nums; }
.pile { --ui-list-ground: var(--ui-raised); inline-size: min(22rem, 90vw); }
</style>
