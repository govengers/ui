<script setup lang="ts">
// ApiKeyCreate: the ApiKeyManager's create dialog. Name, what the key may do and until when it works,
// then the secret the create call answered, shown once: selected with one press, copied with another,
// and the way out says so while it was not copied. Closing, another identity or the end of the
// connection forgets it, also when the create answers later (D60).
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MutationTarget, NoParameters } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import Button from '../../Button/Button.vue'
import CheckboxGroup from '../../Checkbox/CheckboxGroup.vue'
import CopyButton from '../../CopyButton/CopyButton.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import Select from '../../Select/Select.vue'
import { formatDate } from '../../format'
import { useNow } from '../../now'
import { useSubmit } from '../../submit'
import { attempts, expiresAtFor, forgetWhenGone, type ApiKeyScope, type NewApiKey } from './apiKeys'

const props = defineProps<{
  create: MutationTarget<NoParameters, NewApiKey, { secret: string; id?: string | undefined }>
  scopes: readonly ApiKeyScope[]
  /** Days a key may live; 0 means never expires. */
  expiryDays: readonly number[]
}>()
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{
  /** The id of the new key, where the create call answers it. */
  created: [id: string | undefined]
  close: []
}>()

const { t, locale } = useI18n()
const connection = useLiveConnection()
const now = useNow()

const empty = (): { name: string; scopes: string[]; days: number } => ({ name: '', scopes: [], days: props.expiryDays[0] ?? 0 })
const key = reactive(empty())
const until = (days: number): string => formatDate(expiresAtFor(days, now.value.getTime())!, locale.value)
const expiryOptions = computed(() => props.expiryDays.map((days) => ({ value: days, label: days === 0 ? t('ui.never') : t('ui.inDays', { n: days }), hint: days === 0 ? undefined : until(days) })))

const secret = ref('')
/**
 * The secret's layout, apart from the secret: closing forgets the secret at once, while the dialog
 * keeps this layout (title, emptied box) until the next open, so it does not turn into the create
 * form while it fades out (D94).
 */
const showsSecret = ref(false)
const copied = ref(false)
/** The browser refused the copy: a line under the box says to copy by hand. */
const copyFailed = ref(false)
const tries = attempts()

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const current = tries.begin()
  try {
    const created = await connection.value.call(props.create, {}, { name: key.name.trim(), scopes: [...key.scopes], expiresAt: expiresAtFor(key.days, Date.now()) })
    if (!current()) return
    secret.value = created.secret
    showsSecret.value = true
    emit('created', created.id)
    await nextTick()
    copyButton.value?.querySelector('button')?.focus()
  } catch (failure) {
    if (current()) throw failure
  }
})

// No single box is required, one of them is: the browser knows it by the first one, so that a missing
// name and this are said at once.
const boxes = useTemplateRef<HTMLElement>('boxes')
watch([boxes, () => key.scopes.length], ([group, chosen]) => {
  group?.querySelector<HTMLInputElement>('input[name="scopes"]')?.setCustomValidity(chosen > 0 ? '' : t('ui.keyMayMissing'))
}, { flush: 'sync' })

/** Closing forgets the secret, what was typed and a create still running (the layout stays until the next open). */
function forget(): void {
  tries.forget()
  secret.value = ''
  Object.assign(key, empty())
  clear()
}
watch(open, (now) => {
  if (now) showsSecret.value = copied.value = copyFailed.value = false
})
// The secret belongs to the session that created it: another pair or an ended one forgets it.
forgetWhenGone(connection, () => {
  forget()
  open.value = false
})

const copyButton = useTemplateRef<HTMLElement>('copyButton')
const box = useTemplateRef<HTMLElement>('box')
/** One press takes the whole key, for whoever copies by hand; so does a clipboard that refused. */
function selectAll(): void {
  if (secret.value && box.value) document.getSelection()?.selectAllChildren(box.value)
}
function refused(): void {
  copyFailed.value = true
  selectAll()
}
function took(): void {
  copied.value = true
  copyFailed.value = false
}
</script>

<template>
  <Dialog v-model="open" :title="showsSecret ? t('ui.newKeySecret') : t('ui.newApiKey')" :description="showsSecret ? t('ui.secretOnce') : undefined" :form="form" :busy="busy" :error="error" :dirty="showsSecret ? false : undefined" :persistent="showsSecret" @close="forget(); emit('close')">
    <div v-if="showsSecret" class="ui-api-key-create__secret">
      <output ref="box" class="ui-api-key-create__key" dir="ltr" :aria-label="t('ui.newKeySecret')" @click="selectAll" @copy="took">{{ secret }}</output>
      <div ref="copyButton">
        <!-- Closing empties the value, which makes a copy still running stale. -->
        <CopyButton :value="secret" :label="t('ui.copyKey')" variant="secondary" size="md" @click="copyFailed = false" @copied="took" @failed="refused" />
      </div>
      <p v-if="copyFailed" class="ui-api-key-create__refused" role="alert">{{ t('ui.copyFailed') }}</p>
    </div>
    <div v-else class="ui-api-key-create__form">
      <Field :label="t('ui.keyName')" :hint="t('ui.keyNameHint')" :error="errors['name']">
        <Input v-model="key.name" name="name" required autocomplete="off" maxlength="100" />
      </Field>
      <Field :label="t('ui.keyMay')" :error="errors['scopes']" group>
        <div ref="boxes"><CheckboxGroup v-model="key.scopes" name="scopes" :options="scopes" :all="scopes.length > 3 ? t('ui.keyMayAll') : undefined" /></div>
      </Field>
      <Field :label="t('ui.expires')" :hint="key.days === 0 ? t('ui.keyForever') : t('ui.keyUntil', { date: until(key.days) })" :error="errors['expiresAt']">
        <Select v-model="key.days" name="expiresAt" :options="expiryOptions" />
      </Field>
    </div>
    <template #actions="{ close }">
      <Button v-if="showsSecret" :variant="copied ? 'primary' : 'secondary'" @click="open = false">{{ copied ? t('ui.done') : t('ui.closeUncopied') }}</Button>
      <template v-else>
        <Button @click="close">{{ t('ui.cancel') }}</Button>
        <Button type="submit" variant="primary" :data-action="create.name" :loading="busy">{{ t('ui.createKey') }}</Button>
      </template>
    </template>
  </Dialog>
</template>

<style scoped>
.ui-api-key-create__form { display: grid; gap: var(--ui-space-5); }
.ui-api-key-create__secret { display: grid; justify-items: start; gap: var(--ui-space-3); }
/* A typeface in which 0 and O differ, whole on every width, and as high when it was emptied. */
.ui-api-key-create__key { box-sizing: border-box; width: 100%; min-height: calc(2lh + 2 * var(--ui-space-3)); padding: var(--ui-space-3) var(--ui-space-4); background: var(--ui-surface-2); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); line-height: var(--ui-leading); overflow-wrap: anywhere; text-wrap: balance; user-select: all; cursor: text; }
.ui-api-key-create__refused { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
