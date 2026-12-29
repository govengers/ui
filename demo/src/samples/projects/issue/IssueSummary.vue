<script setup lang="ts">
// The plan of an issue on a phone: said in two lines over its text, and changed in a Sheet behind them. The
// text is what a phone is taken out for; nobody should have to scroll past fields to it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import type { Issue } from '../model'
import IssueFacts from '../parts/IssueFacts.vue'
import IssueAge from './IssueAge.vue'
import IssuePlan from './IssuePlan.vue'

const props = defineProps<{ issue: Issue }>()
const { t } = useI18n()
const open = ref(false)
const plan = computed(() => t('projects.issue.planOf', { id: props.issue.id }))
</script>

<template>
  <div class="summary">
    <button type="button" class="press" aria-haspopup="dialog" :aria-label="plan" data-action="issuePlan" @click="open = true"><Icon name="chevron-right" size="sm" /></button>
    <IssueFacts :issue="issue" :without="['id', 'status', 'cycle', 'project']" short />
    <Sheet v-model="open" :title="plan" :dirty="false">
      <div class="plan"><IssuePlan :issue="issue" /><IssueAge :issue="issue" /></div>
    </Sheet>
  </div>
</template>

<style scoped>
.summary { position: relative; display: grid; align-items: center; min-height: var(--ui-touch-min); margin-block: calc(var(--ui-space-2) * -1); padding-inline-end: var(--ui-space-6); }
/* All of it is pressed, and the words stay words for who listens. */
.press { position: absolute; inset: 0 calc(var(--ui-space-2) * -1); display: grid; align-items: center; justify-items: end; padding: 0 var(--ui-space-2); border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-muted); cursor: pointer; }
.summary :deep(.facts) { pointer-events: none; position: relative; }
.plan { display: grid; gap: var(--ui-space-5); }
</style>
