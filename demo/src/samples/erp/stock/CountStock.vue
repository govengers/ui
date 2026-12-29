<script setup lang="ts">
// What really lies there, and why the books said something else: another quantity, or anything at all in
// a place they call empty. Everything planned with it is planned again.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import { itemOf, items } from '../data/catalogue'
import { useWords } from '../words'
import type { Held } from './racks'

const open = defineModel<boolean>({ required: true })
const props = defineProps<{ place: Held }>()
const { t } = useI18n()
const words = useWords()
const send = useCommands()

/** Nothing was in the books when it was opened. It stays the same question while others book there. */
const found = ref(false)
const books = computed(() => props.place.bin?.quantity ?? 0)
const reasons = computed(() => (found.value ? ['found', 'put', 'other'] : ['counted', 'damaged', 'unbooked', 'other']))
const item = ref<string | null>(null)
const counted = ref<number | null>(null)
const reason = ref('')
const other = ref('')
/** What the books said when the counting began. Somebody else may take from the place in the meantime. */
const before = ref(0)
const unit = computed(() => (item.value === null ? 'pcs' : itemOf(item.value).unit))
const amount = computed(() => words.value.quantity(counted.value ?? 0, unit.value))
const most = computed(() => props.place.bin?.capacity ?? (item.value === null ? undefined : itemOf(item.value).perBin))
const least = computed(() => (!found.value ? 0 : unit.value === 'pcs' ? 1 : 0.1))

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const said = before.value
  // Refused, the number of now is in the sentence: whoever sends it again has read it.
  before.value = books.value
  await send('correctStock', { body: { bin: props.place.id, item: item.value!, quantity: counted.value ?? 0, before: said, reason: reason.value === 'other' ? other.value : t(`erp.stock.reasons.${reason.value}`) }, onFailure: 'throw' })
  open.value = false
})
watch(open, (is) => {
  if (!is) return
  clear()
  const { bin } = props.place
  found.value = bin === undefined
  ;[item.value, counted.value, before.value, reason.value, other.value] = [bin?.item ?? null, bin?.quantity ?? null, books.value, reasons.value[0]!, '']
}, { immediate: true })
/** Something would be lost: closing asks first. */
const dirty = computed(() => counted.value !== (found.value ? null : before.value) || reason.value !== reasons.value[0] || (found.value && item.value !== null))
</script>

<template>
  <Dialog v-model="open" :title="t(found ? 'erp.stock.foundTitle' : 'erp.stock.countTitle', { place: place.id })" :description="found && books === 0 ? t('erp.stock.booksEmpty') : t('erp.stock.booksSay', { quantity: words.quantity(books, unit), name: place.bin?.name ?? '' })" :busy="busy" :dirty="dirty">
    <form id="count-stock" class="fields" v-bind="form">
      <Field v-if="found" :label="t('erp.stock.foundItem')" :error="errors['item']" required><Combobox v-model="item" name="item" :options="items.map(({ id, name }) => ({ value: id, label: name, hint: id }))" :placeholder="t('erp.stock.foundItemHint')" /></Field>
      <Field :label="t('erp.stock.counted')" :hint="found && most ? t('erp.stock.most', { quantity: words.quantity(most, unit) }) : undefined" :error="errors['quantity']" required><NumberField v-model="counted" name="quantity" :min="least" :max="most" :max-digits="unit === 'pcs' ? 0 : 1" :unit="words.unit(unit)" /></Field>
      <Field group :label="t('erp.stock.reason')"><RadioGroup v-model="reason" name="reason" :options="reasons.map((value) => ({ value, label: t(`erp.stock.reasons.${value}`) }))" /></Field>
      <Field v-if="reason === 'other'" :label="t('erp.stock.reasonText')" :error="errors['other']" required><Input v-model="other" name="other" /></Field>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('ui.cancel') }}</Button>
      <Button type="submit" form="count-stock" variant="primary" data-action="correctStock" :loading="busy" :disabled="!found && counted === books">{{ t(!found ? 'erp.stock.sendCount' : counted === null ? 'erp.stock.sendPlain' : 'erp.stock.sendFound', { quantity: amount }) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
.error { margin: 0; color: var(--ui-danger); }
</style>
