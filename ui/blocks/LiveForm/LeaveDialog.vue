<script setup lang="ts" generic="Item, Patch extends object">
// LeaveDialog: the question before unsaved edits are lost, in the page and with the names of the fields,
// in place of the browser's box. Put it inside the <form>; useLiveForm's leave guard asks through it
// while it is there.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import { labelOf } from './controls'
import type { LiveFormState } from './liveForm'

const props = defineProps<{
  form: LiveFormState<Item, Patch>
  /** The update call's name, `data-action` of "Save and leave". */
  action: string
  /** Saves as the form's own Button does; true when it went through. Default: `form.save` with the <form>. */
  save?: (() => Promise<boolean>) | undefined
}>()
const { t, locale } = useI18n()
const root = useTemplateRef<HTMLElement>('root')
const formElement = (): HTMLFormElement | null => root.value?.closest('form') ?? null

const open = ref(false)
let answer: ((leave: boolean) => void) | undefined
const unsaved = ref<readonly string[]>([])
const names = computed(() => new Intl.ListFormat(locale.value).format(unsaved.value))

function ask(): Promise<boolean> {
  // A second way out while the first is still asked about.
  answer?.(false)
  const form = formElement()
  unsaved.value = props.form.touched.value.map((name) => (form ? labelOf(form, name) : name))
  open.value = true
  return new Promise((resolve) => (answer = resolve))
}
function reply(leave: boolean): void {
  open.value = false
  answer?.(leave)
  answer = undefined
}
/** The dialog goes first: a field that is refused has the focus on the page, not under the dialog. */
async function saveAndLeave(): Promise<void> {
  const go = answer
  answer = undefined
  open.value = false
  await nextTick()
  const form = formElement()
  const saved = form?.checkValidity() !== false && await (props.save?.() ?? props.form.save(form))
  // Somebody may have typed on while it was saved.
  go?.(saved && !props.form.dirty.value)
}
/** A question is about one form. When another one stands here, that one asks here; of the last one, which is no longer on the page, the browser asks. */
const ends = (leave: typeof props.form.leave): void => {
  if (leave.value === ask) leave.value = undefined
  if (open.value) reply(false)
}
onMounted(() => (props.form.leave.value = ask))
watch(() => props.form.leave, (now, before) => {
  ends(before)
  now.value = ask
})
onBeforeUnmount(() => {
  ends(props.form.leave)
  answer?.(false)
})
</script>

<template>
  <div ref="root" class="ui-leave-dialog">
    <Dialog v-model="open" :title="t('ui.leaveTitle')" :description="t('ui.leaveText', { names })" @close="reply(false)">
      <template #actions>
        <Button @click="reply(false)">{{ t('ui.keepEditing') }}</Button>
        <Button variant="danger-quiet" @click="reply(true)">{{ t('ui.leaveDrop') }}</Button>
        <Button variant="primary" :data-action="action" @click="saveAndLeave">{{ t('ui.leaveSave') }}</Button>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
/* No gap of the form around something that is not there. */
.ui-leave-dialog { position: absolute; }
</style>
