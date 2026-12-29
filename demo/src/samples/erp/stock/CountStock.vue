<script setup lang="ts">
// What really lies there, and why the books said something else. Everything planned with it is planned again.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import { useWords } from '../words'
import type { BinRow } from '../world/rows'

const open = defineModel<boolean>({ required: true })
const props = defineProps<{ bin: BinRow }>()
const { t } = useI18n()
const words = useWords()
const send = useCommands()

const reasons = ['counted', 'damaged', 'unbooked', 'other'] as const
const counted = ref<number | null>(null)
const reason = ref<string>('counted')
const other = ref('')
/** What the books said when the counting began. Somebody else may take from the place in the meantime. */
let before = 0
watch(open, (is) => { if (is) [counted.value, before, reason.value, other.value] = [props.bin.quantity, props.bin.quantity, 'counted', ''] }, { immediate: true })
const amount = computed(() => words.value.quantity(counted.value ?? 0, props.bin.unit))

const { form, busy, error, errors } = useSubmit(async () => {
  const said = before
  // Refused, the number of now is in the sentence: whoever sends it again has read it.
  before = props.bin.quantity
  await send('correctStock', { body: { bin: props.bin.id, quantity: counted.value ?? 0, before: said, reason: reason.value === 'other' ? other.value : t(`erp.stock.reasons.${reason.value}`) }, onFailure: 'throw' })
  open.value = false
})
</script>

<template>
  <Dialog v-model="open" :title="t('erp.stock.countTitle', { place: bin.id })" :description="t('erp.stock.booksSay', { quantity: words.quantity(bin.quantity, bin.unit) })" :busy="busy">
    <form id="count-stock" class="fields" v-bind="form">
      <Field :label="t('erp.stock.counted')" :error="errors['quantity']" required><NumberField v-model="counted" name="quantity" :min="0" :max="bin.capacity" :max-digits="bin.unit === 'pcs' ? 0 : 1" :unit="words.unit(bin.unit)" /></Field>
      <Field group :label="t('erp.stock.reason')"><RadioGroup v-model="reason" name="reason" :options="reasons.map((value) => ({ value, label: t(`erp.stock.reasons.${value}`) }))" /></Field>
      <Field v-if="reason === 'other'" :label="t('erp.stock.reasonText')" required><Input v-model="other" name="other" /></Field>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('ui.cancel') }}</Button>
      <Button type="submit" form="count-stock" variant="primary" data-action="correctStock" :loading="busy" :disabled="counted === bin.quantity">{{ t('erp.stock.sendCount', { quantity: amount }) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
.error { margin: 0; color: var(--ui-danger); }
</style>
