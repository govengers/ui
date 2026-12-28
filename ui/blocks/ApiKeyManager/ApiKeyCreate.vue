<script setup lang="ts">
// ApiKeyCreate: the ApiKeyManager's create dialog. Name, what the key may do and until when it works, all
// filled in when it takes the place of another key; then the secret the create call answered, shown once: selected with one press, copied with another,
// and the way out says so while it was not copied. Closing, another identity or the end of the
// connection forgets it, also when the create answers later (D60).
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { prepareCall, type MutationTarget, type NoParameters } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import Button from '../../Button/Button.vue'
import CheckboxGroup from '../../Checkbox/CheckboxGroup.vue'
import CopyButton from '../../CopyButton/CopyButton.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import Kbd from '../../Kbd/Kbd.vue'
import Select from '../../Select/Select.vue'
import { formatDate, formatDateTime } from '../../format'
import { useNow } from '../../now'
import { endRepeats, rememberFocus } from '../../focus'
import { useSubmit } from '../../submit'
import { daysLike, expiresAtFor, forgetWhenGone, keyState, type ApiKeyRow, type ApiKeyScope, type CreatedApiKey, type NewApiKey } from './apiKeys'

const props = defineProps<{
  create: MutationTarget<NoParameters, NewApiKey, CreatedApiKey>
  scopes: readonly ApiKeyScope[]
  /** Days a key may live; 0 means never expires. */
  expiryDays: readonly number[]
  /** The key this one is made to replace: its name, its rights and a life as long as it had. */
  like?: ApiKeyRow | undefined
  /** That one as it is now; none when somebody has revoked it meanwhile. */
  old?: ApiKeyRow | undefined
  /** The new one was in the list and is not any more: somebody has revoked it while its secret stands here. */
  gone?: boolean | undefined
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
const offered = (scope: string): boolean => props.scopes.some(({ value }) => value === scope)
/** What the old key may do and this page has no box for: said, or the new one does less and nobody knows. */
const lost = computed(() => (props.like?.scopes ?? []).filter((scope) => !offered(scope)))
const replaces = computed(() => {
  if (!props.like) return undefined
  if (!props.old || keyState(props.old, now.value.getTime()) === 'expired') return t('ui.replaceKeyLate')
  // With the hour: whoever changes a script wants to know how long there is.
  return props.old.expiresAt ? t('ui.replaceKeyUntil', { date: formatDateTime(props.old.expiresAt, locale.value) }) : undefined
})
const until = (days: number): string => formatDate(expiresAtFor(days, now.value.getTime())!, locale.value)
const expiryOptions = computed(() => props.expiryDays.map((days) => ({ value: days, label: days === 0 ? t('ui.never') : t('ui.inDays', { n: days }) })))

const secret = ref('')
/** What was asked for, beside the secret: which key it is, and what may be done with it. */
const made = ref<Pick<ApiKeyRow, 'name' | 'scopes' | 'expiresAt'>>()
const about = computed(() => {
  if (!made.value) return ''
  const { scopes, expiresAt } = made.value
  const may = new Intl.ListFormat(locale.value).format(scopes.map((scope) => props.scopes.find(({ value }) => value === scope)?.label ?? scope))
  return `${may || t('ui.keyMayNothing')}. ${expiresAt ? t('ui.keyUntil', { date: formatDate(expiresAt, locale.value) }) : t('ui.keyForever')}`
})
/**
 * The secret's layout, apart from the secret: closing forgets the secret at once, while the dialog
 * keeps this layout (title, emptied box) until the next open, so it does not turn into the create
 * form while it fades out (D94).
 */
const showsSecret = ref(false)
const copied = ref(false)
/** The browser refused the copy: a line under the box says how it goes by hand, with a finger or with keys. */
const copyFailed = ref<false | 'finger' | 'keys'>(false)
/** The height of the box that held the secret: emptied, it does not shrink while the dialog fades out. */
const height = ref<number>()

const { form, busy, error, errors, clear } = useSubmit(async (signal, once) => {
  const { body: asked, idempotencyKey } = once({ name: key.name.trim(), scopes: [...key.scopes], days: key.days }, ({ days, ...rest }) => prepareCall(props.create, { ...rest, expiresAt: expiresAtFor(days, Date.now()) }))
  const created = await connection.value.call(props.create, {}, asked, { idempotencyKey })
  // Closed or somebody else by now (`clear`): a secret that comes late is not shown.
  if (signal.aborted) return
  secret.value = created.secret
  // The server may have given it a shorter life, or fewer rights.
  made.value = { ...asked, ...(created.scopes && { scopes: created.scopes }), ...(created.expiresAt !== undefined && { expiresAt: created.expiresAt }) }
  showsSecret.value = true
  emit('created', created.id)
})
// Not before the dialog can be worked in again. On "Close" the next Enter would take the only secret away.
watch(busy, (now) => {
  if (now || !secret.value) return
  endRepeats()
  copyBox.value?.querySelector('button')?.focus()
}, { flush: 'post' })

// No single box is required, one of them is: the browser knows it by the first one, so that a missing
// name and this are said at once.
const boxes = useTemplateRef<HTMLElement>('boxes')
watch([boxes, () => key.scopes.length], ([group, chosen]) => {
  group?.querySelector<HTMLInputElement>('input[name="scopes"]')?.setCustomValidity(chosen > 0 ? '' : t('ui.keyMayMissing'))
}, { flush: 'sync' })

// What is not offered any more has no box to untick it with: it is not asked for either.
watch(() => props.scopes, () => { key.scopes = key.scopes.filter(offered) })

/** Closing forgets the secret and a create still running; what was typed stays until the next open, out of sight. */
function forget(): void {
  height.value = box.value?.offsetHeight
  secret.value = ''
  clear()
}
watch(open, (now) => {
  if (!now) return
  showsSecret.value = copied.value = copyFailed.value = false
  height.value = undefined
  Object.assign(key, empty())
  if (props.like) Object.assign(key, { name: props.like.name, scopes: props.like.scopes.filter(offered), days: daysLike(props.like, props.expiryDays) ?? key.days })
}, { immediate: true })
// The secret belongs to the session that created it: another pair or an ended one forgets it.
forgetWhenGone(connection, () => {
  forget()
  Object.assign(key, empty())
  open.value = false
})

// Of no use to anybody now: it goes, and the one way on is out.
watch(() => props.gone, async (gone) => {
  if (!gone || !secret.value) return
  const back = rememberFocus()
  secret.value = ''
  await nextTick()
  back()
}, { flush: 'pre' })

const copyBox = useTemplateRef<HTMLElement>('copyBox')
const copyButton = useTemplateRef<InstanceType<typeof CopyButton>>('copyButton')
const box = useTemplateRef<HTMLElement>('box')
/** One press takes the whole key, for whoever copies by hand; so does a clipboard that refused. */
function selectAll(): void {
  if (secret.value && box.value) document.getSelection()?.selectAllChildren(box.value)
}
function refused(): void {
  copyFailed.value = matchMedia('(pointer: coarse)').matches ? 'finger' : 'keys'
  selectAll()
}
function took(): void {
  copied.value = true
  copyFailed.value = false
}
function tookByHand(): void {
  took()
  copyButton.value?.forget()
}
</script>

<template>
  <Dialog v-model="open" :title="showsSecret ? t('ui.newKeySecret') : like ? t('ui.replaceKey', { name: like.name }) : t('ui.newApiKey')" :description="[showsSecret && !gone && t('ui.secretOnce'), replaces].filter(Boolean).join(' ') || undefined" :form="form" :busy="busy" :error="error" :dirty="showsSecret ? false : undefined" :persistent="showsSecret && !copied && !gone" @close="forget(); emit('close')">
    <div v-if="showsSecret" class="ui-api-key-create__secret">
      <p class="ui-api-key-create__about"><strong>{{ made?.name }}</strong> {{ gone ? '' : about }}</p>
      <p v-if="gone" role="alert">{{ t('ui.keyGone') }}</p>
      <template v-else>
        <output ref="box" class="ui-api-key-create__key" dir="ltr" :style="{ minHeight: height && `${height}px` }" :aria-label="t('ui.newKeySecret')" @click="selectAll" @copy="tookByHand">{{ secret }}</output>
        <div ref="copyBox">
          <!-- Closing empties the value, which makes a copy still running stale. -->
          <CopyButton ref="copyButton" :value="secret" :label="t('ui.copyKey')" :variant="copied || copyFailed ? 'secondary' : 'primary'" size="md" @click="copyFailed = false" @copied="took" @failed="refused" />
        </div>
        <p v-if="copyFailed" class="ui-api-key-create__refused" role="alert">
          <template v-if="copyFailed === 'finger'">{{ t('ui.copyByFinger') }}</template>
          <template v-else>{{ t('ui.copyByKeys') }} <Kbd keys="mod+c" /></template>
        </p>
      </template>
    </div>
    <div v-else class="ui-api-key-create__form">
      <Field :label="t('ui.keyName')" :hint="t('ui.keyNameHint')" :error="errors['name']">
        <Input v-model="key.name" name="name" required autocomplete="off" :limit="100" />
      </Field>
      <Field :label="t('ui.keyMay')" :hint="lost.length > 0 ? t('ui.replaceKeyLess', { scopes: lost.join(', ') }) : undefined" :error="errors['scopes']" group>
        <div ref="boxes"><CheckboxGroup v-model="key.scopes" name="scopes" :options="scopes" :all="scopes.length > 3 ? t('ui.keyMayAll') : undefined" /></div>
      </Field>
      <Field :label="t('ui.expires')" :hint="key.days === 0 ? t('ui.keyForever') : t('ui.keyUntil', { date: until(key.days) })" :error="errors['expiresAt']">
        <Select v-model="key.days" name="expiresAt" :options="expiryOptions" />
      </Field>
    </div>
    <template #actions="{ close }">
      <Button v-if="showsSecret" :variant="copied ? 'primary' : 'secondary'" @click="open = false">{{ t(gone ? 'ui.close' : copied ? 'ui.done' : 'ui.closeUncopied') }}</Button>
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
/* A typeface in which 0 and O differ, whole on every width. */
.ui-api-key-create__key { box-sizing: border-box; width: 100%; padding: var(--ui-space-3) var(--ui-space-4); background: var(--ui-surface-2); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); line-height: var(--ui-leading); overflow-wrap: anywhere; text-wrap: balance; user-select: all; cursor: text; }
.ui-api-key-create__about { color: var(--ui-ink-2); font-size: var(--ui-text-sm); line-height: var(--ui-leading); overflow-wrap: anywhere; text-wrap: pretty; }
.ui-api-key-create__about > strong { display: block; color: var(--ui-ink); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.ui-api-key-create__refused { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
