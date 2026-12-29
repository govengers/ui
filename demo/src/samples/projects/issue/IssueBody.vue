<script setup lang="ts">
// What an issue says, and the way to change it: its text with the boxes to tick, or the fields while
// somebody edits them.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import type { Issue } from '../model'
import IssueText from '../parts/IssueText.vue'
import IssueEdit from './IssueEdit.vue'
import { useTalk } from './talk'

const props = defineProps<{ issue: Issue }>()
const { t } = useI18n()
const talk = useTalk()
const begun = computed(() => talk.of(props.issue.id))
</script>

<template>
  <IssueEdit v-if="begun.editing" :key="issue.id" :issue="issue" :first="begun.editing" @close="begun.editing = null" />
  <IssueText v-else-if="issue.text" :issue="issue" />
  <p v-else class="none">{{ t('projects.issue.noText') }} <Button size="sm" @click="begun.editing = 'text'">{{ t('projects.issue.write') }}</Button></p>
</template>

<style scoped>
.none { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); color: var(--ui-muted); }
</style>
