<script setup lang="ts">
// The foot of the pane: the next step of the issue, a second answer where there is one, and what is
// rarely done in a menu. The page of the issue has the same in its head.
import { computed } from 'vue'
import Button from '../../../../../ui/Button/Button.vue'
import Menu from '../../../../../ui/Menu/Menu.vue'
import type { PageAction } from '../../../../../ui/PageHeader/PageActions.vue'
import type { IssueRecord } from '../server/reads'
import { useIssueActions } from './actions'
import { useTalk } from './talk'

const props = defineProps<{ record: IssueRecord }>()
const emit = defineEmits<{ deleted: []; /** A report was accepted or declined. */ answered: [] }>()
const { actions, steady } = useIssueActions(() => props.record, useTalk(), { deleted: () => emit('deleted'), answered: () => emit('answered') })

const isRare = ({ action, danger }: PageAction): boolean => action === undefined || danger === true
const rare = computed(() => actions.value.filter(isRare).map(({ label, icon, danger, action, run }) => ({ label, icon, danger, action, run })))
/** The next step stands first, so that it keeps its place and the focus whatever comes beside it. */
const answers = computed(() => actions.value.filter((action) => !isRare(action)).sort((left, right) => Number(right.primary ?? false) - Number(left.primary ?? false)))
</script>

<template>
  <Button v-for="({ label, action, primary, quiet, loading, run }, at) in answers" :key="at" :variant="primary && !quiet ? 'primary' : 'secondary'" :data-action="action" :loading="loading" v-bind="steady" @click="run?.()">{{ label }}</Button>
  <Menu v-if="rare.length > 0" class="rare" :items="rare" />
</template>

<style scoped>
.rare { margin-inline-start: auto; }
</style>
