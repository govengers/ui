<script setup lang="ts">
// The foot of the pane: the next step of the issue, a second answer where there is one, and what is
// rarely done in a menu. The page of the issue has the same in its head.
import { computed, useTemplateRef, type ComponentPublicInstance } from 'vue'
import Button from '../../../../../ui/Button/Button.vue'
import Menu from '../../../../../ui/Menu/Menu.vue'
import type { PageAction } from '../../../../../ui/PageHeader/PageActions.vue'
import type { Issue } from '../model'
import { useLift } from '../parts/lift'
import { useIssueActions } from './actions'
import { useTalk } from './talk'

const props = defineProps<{ issue: Issue }>()
const emit = defineEmits<{ deleted: []; /** A report was taken in or declined. */ answered: [] }>()
const { actions } = useIssueActions(() => props.issue, useTalk(), { deleted: () => emit('deleted'), answered: () => emit('answered') })

const isRare = ({ action, danger }: PageAction): boolean => action === undefined || danger === true
const rare = computed(() => actions.value.filter(isRare).map(({ label, icon, danger, action, run }) => ({ label, icon, danger, action, run })))
/** The next step stands first, so that it keeps its place and the focus whatever comes beside it. */
const answers = computed(() => actions.value.filter((action) => !isRare(action)).sort((left, right) => Number(right.primary ?? false) - Number(left.primary ?? false)))

const menu = useTemplateRef<ComponentPublicInstance>('menu')
useLift(computed(() => (menu.value?.$el as HTMLElement | undefined)?.parentElement))
</script>

<template>
  <Button v-for="({ label, action, primary, run }, at) in answers" :key="at" :variant="primary ? 'primary' : 'secondary'" :data-action="action" @click="run?.()">{{ label }}</Button>
  <Menu v-if="rare.length > 0" ref="menu" class="rare" :items="rare" />
</template>

<style scoped>
.rare { margin-inline-start: auto; }
</style>
