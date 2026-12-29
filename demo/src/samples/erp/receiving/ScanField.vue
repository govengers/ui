<script setup lang="ts">
// One field for everything a scanner or a hand puts in: an item, a place, a number of pieces, another
// order. A scanner types and presses Enter, so Enter only ever finds something and never books in.
import { ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'

const props = defineProps<{
  label: string
  /** Does what the text asks for; answers why not, in a sentence, or nothing when it was understood. */
  take: (text: string) => string | undefined
  /** The one that is ready for the first scan when the page or its pane opens. */
  ready?: boolean
}>()
const text = defineModel<string>({ default: '' })
const { t } = useI18n()
const wrong = ref<string>()
const field = useTemplateRef<InstanceType<typeof Input>>('field')

function enter(): void {
  if (text.value.trim() === '') return
  wrong.value = props.take(text.value.trim())
  if (wrong.value === undefined) text.value = ''
  else field.value?.select()
}
/** The field has the focus as soon as a delivery opens. The keyboard of a phone comes only when somebody taps it: a scanner needs none. */
const typing = ref(false)
defineExpose({
  focus: () => field.value?.focus(),
  /** What stands in it and was not entered yet is entered now; answers whether there was anything. */
  enterRest(): boolean {
    if (text.value.trim() === '') return false
    enter()
    return true
  },
})
</script>

<template>
  <form class="scan" novalidate @submit.prevent="enter">
    <Field :label="label" hide-label :error="wrong">
      <Input ref="field" v-model="text" name="scan" size="lg" :autofocus="ready || undefined" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" :inputmode="typing ? 'text' : 'none'" :placeholder="label" :aria-description="t('erp.receive.scanHint')" @pointerdown="typing = true" @blur="typing = false" @update:model-value="wrong = undefined">
        <template #prefix><Icon name="scan-barcode" /></template>
      </Input>
    </Field>
  </form>
</template>
