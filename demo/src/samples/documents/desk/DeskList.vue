<script setup lang="ts">
// The pile, each document with its page in small: a sender is known by the look of the paper.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { Id } from '../model/types'
import PageThumb from '../parts/PageThumb.vue'
import type { DeskItem } from '../world'
import { usePile } from './pile'

const props = defineProps<{ items: readonly DeskItem[]; /** Which half: another one is another list. */ of: string; /** Its documents open on a page of their own. */ alone?: boolean; loading?: boolean }>()
defineEmits<{ open: [] }>()
const current = defineModel<Id | null>({ required: true })
const { t } = useI18n()
const rowsOf = usePile()
const groups = computed(() => rowsOf(props.items))
const list = useTemplateRef<{ focus(id: string): void }>('list')
defineExpose({ focus: (id: Id) => list.value?.focus(id) })
</script>

<template>
  <ItemList ref="list" v-model="current" :label="t('documents.desk.waiting')" :groups="groups" :of="of" :follow="!alone" :loading="loading" :loading-rows="9" :level="2" @open="$emit('open')">
    <template #lead="{ item }"><PageThumb :document="item.item.document" class="page" /></template>
    <!-- A number breaks into two lines nowhere. -->
    <template #title="{ item }"><template v-for="(word, index) in item.title.split(' ')" :key="index">{{ index > 0 ? ' ' : '' }}<span class="word">{{ word }}</span></template></template>
  </ItemList>
</template>

<style scoped>
.page { inline-size: 2.5rem; }
.word { display: inline-block; max-inline-size: 100%; }
</style>
