<script setup lang="ts">
// One approval beside the list: the page it is about, what was asked, and the way it takes from one
// person to the next with everything they said. Until when stands with the person who has it, and only there.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ApprovalRoute from '../../../../../ui/blocks/ApprovalRoute/ApprovalRoute.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import PageButton from '../parts/PageButton.vue'
import { routeProps } from '../parts/route'
import { useWords } from '../words'
import type { ShownRoute } from '../world'

const props = defineProps<{ route: ShownRoute }>()
defineEmits<{ read: [] }>()
const { t } = useI18n()
const words = useWords()
const over = computed(() => props.route.finishedAt !== null)
const facts = computed((): Description[] => [
  { key: 'from', label: t('documents.approvals.facts.from'), value: props.route.from },
  ...(props.route.amount === null ? [] : [{ key: 'amount', label: t('documents.approvals.facts.amount'), value: words.value.money(props.route.amount) }]),
  { key: 'asked', label: t('documents.approvals.facts.asked'), value: t('documents.approvals.askedMessage', { person: words.value.person({ id: props.route.askedBy, name: props.route.askedByName }), when: words.value.since(props.route.at) }) },
  ...(over.value ? [{ key: 'finished', label: t('documents.approvals.facts.finished'), value: words.value.when(props.route.finishedAt!) }] : []),
])
</script>

<template>
  <div class="record">
    <div class="top">
      <PageButton :page="route.page" :label="t('documents.approvals.read')" @click="$emit('read')" />
      <DescriptionList :items="facts" :columns="1" stacked />
    </div>
    <p v-if="route.message" class="message">{{ route.message }}</p>
    <ApprovalRoute v-bind="routeProps(route)" />
  </div>
</template>

<style scoped>
.record { display: grid; gap: var(--ui-space-5); }
/* The way through the people is what one opens it for: the page is as large as it takes to know it, and a press reads it. */
.top { display: grid; grid-template-columns: minmax(4.5rem, 2fr) minmax(0, 5fr); gap: var(--ui-space-4); align-items: start; }
.message { margin: 0; line-height: var(--ui-leading); }
</style>
