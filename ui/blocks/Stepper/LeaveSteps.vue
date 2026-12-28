<script setup lang="ts">
// LeaveSteps: the question before a page is left in the middle of a Stepper.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'

const { t } = useI18n()
const open = ref(false)
let answer: ((leave: boolean) => void) | undefined
/** True when they want to leave. A second way out while the first is still asked about stays. */
function ask(): Promise<boolean> {
  answer?.(false)
  open.value = true
  return new Promise((resolve) => (answer = resolve))
}
function reply(leave: boolean): void {
  open.value = false
  answer?.(leave)
  answer = undefined
}
defineExpose({ ask })
</script>

<template>
  <!-- Out of the grid: no gap for something that is not there. -->
  <div class="ui-leave-steps">
    <Dialog v-model="open" size="sm" :title="t('ui.leaveSteps')" :description="t('ui.leaveStepsText')" @close="reply(false)">
      <template #actions>
        <Button @click="reply(false)">{{ t('ui.keepEditing') }}</Button>
        <Button variant="danger-quiet" @click="reply(true)">{{ t('ui.leave') }}</Button>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.ui-leave-steps { position: absolute; }
</style>
