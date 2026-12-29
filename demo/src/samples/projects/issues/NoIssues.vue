<script setup lang="ts">
// What stands in the board and in the list where there is nothing to show: what a filter left out comes back with one
// press; else the way to the issues that could stand here, and where there are none at all, to the first one.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useNewIssue } from '../newIssue'
import { useIssuesView } from './view'

const { t } = useI18n()
const view = useIssuesView()
const create = useNewIssue()
/** A cycle is filled from the backlog, unless that is empty, too. */
const fromBacklog = computed(() => view.cycle !== null && view.counts?.backlog !== 0)
const about = computed(() => (view.cycle === null ? view.tab : fromBacklog.value ? 'cycle' : 'open'))
</script>

<template>
  <EmptyState v-if="view.narrowed" :query="view.search" :filters="view.narrowedBy"><template #action><Button @click="view.clear()">{{ t('ui.clearFilters') }}</Button></template></EmptyState>
  <EmptyState v-else kind="first-use" :title="view.cycle === null ? t(`projects.board.empty.${view.tab}`) : t('projects.board.empty.cycle', { number: view.cycle })" :description="t(`projects.board.emptyText.${about}`)">
    <!-- What customers report comes by itself. -->
    <template v-if="view.tab !== 'triage'" #action>
      <Button v-if="fromBacklog" variant="primary" @click="view.tab = 'backlog'">{{ t('projects.board.toBacklog') }}</Button>
      <Button v-else variant="primary" data-action="createIssue" @click="create(view.cycle === null ? undefined : { cycle: view.cycle })"><template #icon><Icon name="plus" /></template>{{ t('projects.frame.newIssue') }}</Button>
    </template>
  </EmptyState>
</template>
