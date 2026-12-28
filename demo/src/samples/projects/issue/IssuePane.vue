<script setup lang="ts">
// The issue that was opened on a page about something else, to look at and to change: beside what is in
// the `list` slot where both have room, else over the page.
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { to } from '../areas'
import type { IssueRecord } from '../server/reads'
import { live } from '../world'
import IssueBrief from './IssueBrief.vue'
import IssueFoot from './IssueFoot.vue'
import { useOpening } from './opening'
import { provideTalk } from './talk'

defineSlots<{ list?: () => unknown }>()
const { t } = useI18n()
const router = useRouter()
const { open, walk } = useOpening()
const talk = provideTalk()
watch(open, () => { talk.editing = null })
useShortcuts(() => t('projects.nav.issue'), () => (open.value === null ? [] : [{ keys: 'o', label: t('projects.board.openPage'), run: () => { if (open.value !== null) void router.push(to('issue', { params: { id: open.value } })!) } }]))
</script>

<template>
  <DetailDrawer v-model="open" :walk="walk" :target="live.issue" sync-query :title="(record: IssueRecord) => record.issue.title" :gone="t('projects.issue.gone', { id: open })" :to="(id) => to('issue', { params: { id } })!">
    <template v-if="$slots.list" #list><slot name="list" /></template>
    <template #status="{ item }"><span class="id">{{ item.issue.id }}</span></template>
    <template #default="{ item }"><IssueBrief :record="item" /></template>
    <template #actions="{ item }"><IssueFoot :issue="item.issue" @deleted="open = null" /></template>
  </DetailDrawer>
</template>

<style scoped>
.id { color: var(--ui-muted); font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); }
</style>
