<script setup lang="ts">
// The same paper came twice. Where the first one is, and a look at both; the second is thrown away or
// filed like any other.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { useWords } from '../words'
import { live, type DeskItem } from '../world'
import FactList from './FactList.vue'

const props = defineProps<{ item: DeskItem }>()
defineEmits<{ compare: [] }>()
const { t } = useI18n()
const words = useWords()
const read = useLive(live.document, () => ({ id: props.item.document.duplicateOf! }))
const first = computed(() => read.data.value?.document)
</script>

<template>
  <div class="twice">
    <p v-if="first">{{ t('documents.desk.duplicateText', { document: first.title, source: t(`documents.words.source.${first.source}`), when: words.since(first.arrivedAt), state: t(`documents.desk.states.${first.state}`) }) }}</p>
    <Skeleton v-else :lines="2" />
    <Button @click="$emit('compare')">{{ t('documents.desk.compare') }}</Button>
    <FactList :fields="item.document.fields" :names="item.names" />
  </div>
</template>

<style scoped>
.twice { display: grid; justify-items: start; gap: var(--ui-space-4); }
.twice > ul { inline-size: 100%; }
p { margin: 0; text-wrap: pretty; }
</style>
