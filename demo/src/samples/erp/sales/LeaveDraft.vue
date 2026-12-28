<script setup lang="ts">
// Asks before an order that is not saved is lost: on with it, out without it, or saved first.
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'

const props = defineProps<{ what: string; /** True when it went through. */ save: () => Promise<boolean> }>()
const { t } = useI18n()
const open = ref(false)
let answer: ((leave: boolean) => void) | undefined
function reply(leave: boolean): void {
  open.value = false
  answer?.(leave)
  answer = undefined
}
async function saveFirst(): Promise<void> {
  const go = answer
  answer = undefined
  open.value = false
  go?.(await props.save())
}
onBeforeUnmount(() => answer?.(false))
defineExpose({
  ask(): Promise<boolean> {
    answer?.(false)
    open.value = true
    return new Promise((resolve) => (answer = resolve))
  },
})
</script>

<template>
  <Dialog v-model="open" :title="t('ui.leaveTitle')" :description="t('ui.leaveText', { names: what })" @close="reply(false)">
    <template #actions>
      <Button @click="reply(false)">{{ t('ui.keepEditing') }}</Button>
      <Button variant="danger-quiet" @click="reply(true)">{{ t('ui.leaveDrop') }}</Button>
      <Button variant="primary" data-action="saveSalesOrder" @click="saveFirst">{{ t('ui.leaveSave') }}</Button>
    </template>
  </Dialog>
</template>
