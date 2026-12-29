<script setup lang="ts">
// ApiKeyManager: the user's API keys over livewire (D60). A list and not a table, the same on a phone:
// what the key is called and how it starts, what it may do, when it was used and until when it works.
// "New API key" (ApiKeyCreate: the secret shown once), Replace on a key that ends, and revoke behind a question that names the key
// and says when it was used last. The block holds no rows of its own: pushes re-render it.
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ListResponse, LiveTarget, MutationTarget, NoParameters } from '@/api/runtime'
import { useLiveConnection, useLiveList } from '@/api/vue'
import Badge from '../../Badge/Badge.vue'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { isOwn } from '../../changed'
import { useFailure } from '../../failure'
import { formatAge, formatDate, formatDateTime } from '../../format'
import { useNow } from '../../now'
import { vWithin } from '../../rows'
import { errorText, useSubmit } from '../../submit'
import ApiKeyCreate from './ApiKeyCreate.vue'
import { forgetWhenGone, inOrder, keyState, nameOf, type ApiKeyRow, type ApiKeyScope, type CreatedApiKey, type NewApiKey } from './apiKeys'

const props = withDefaults(defineProps<{
  /** `ui.apiKeys` by default: say what they are for where the page around it is called API keys already. */
  title?: string | undefined
  /** The caller's keys, read whole, e.g. live.apiKeys. */
  target: LiveTarget<never, ListResponse<ApiKeyRow>>
  /** Answers the row plus `secret`; declared without an upserts effect (the card says why). */
  create: MutationTarget<NoParameters, NewApiKey, CreatedApiKey>
  revoke: MutationTarget<{ id: string }, undefined, unknown>
  /** The scopes a key may carry; at least one. */
  scopes: readonly ApiKeyScope[]
  /** The expiry choices in days, the first preselected; 0 is never. */
  expiryDays?: readonly number[] | undefined
}>(), { expiryDays: () => [90, 30, 365, 0] })

const { t, locale } = useI18n()
const connection = useLiveConnection()
const list = useLiveList(props.target)
const { failure, trying } = useFailure(list)
const now = useNow()
const rows = computed(() => inOrder(list.items.value, now.value.getTime()).map((key) => ({ ...key, state: keyState(key, now.value.getTime()) })))
const none = computed(() => rows.value.length === 0 && !list.loading.value && !list.error.value)
const labelsOf = (key: ApiKeyRow): string => key.scopes.map((scope) => props.scopes.find((known) => known.value === scope)?.label ?? scope).join(', ')
const endText = (key: ApiKeyRow): string => (key.expiresAt ? t('ui.expiresOn', { date: formatDate(key.expiresAt, locale.value) }) : t('ui.expiresNever'))
const usedText = (key: ApiKeyRow): string => (key.lastUsedAt ? t('ui.lastUsedAge', { age: formatAge(key.lastUsedAt, locale.value, now.value) }) : t('ui.neverUsed'))
/** In the question with the minute: whoever revokes a key that leaked wants to know. */
function usedExactly(key: ApiKeyRow): string {
  if (!key.lastUsedAt) return t('ui.neverUsed')
  const [age, at] = [formatAge(key.lastUsedAt, locale.value, now.value), formatDateTime(key.lastUsedAt, locale.value)]
  return t('ui.lastUsedAge', { age: at.startsWith(age) ? at : `${age} (${at})` })
}

const creating = ref(false)
/** The key that ends and gets a new one like it. */
const replacing = shallowRef<ApiKeyRow>()
function make(like?: ApiKeyRow): void {
  replacing.value = like
  creating.value = true
}
/** The key that was just made: its row is tinted once the dialog is gone. */
const made = ref<string>()
const fresh = ref<string>()
/** It was in the list and is not any more, while its secret may still stand there. */
const madeGone = ref(false)
watch([made, () => list.items.value.some(({ id }) => id === made.value)], ([id, there], [before, was]) => { madeGone.value = id === before && ((was && !there) || (madeGone.value && !there)) })

/** The key a dialog is about, as it is now: another tab may have revoked it, a program may have used it since. */
const nowOf = (key: ApiKeyRow | undefined): ApiKeyRow | undefined => key && list.items.value.find(({ id }) => id === key.id)

/** The key as it was when it was asked about, for the words while the dialog goes. */
const asked = shallowRef<ApiKeyRow>()
const revokeOpen = ref(false)
const revoking = computed(() => nowOf(asked.value) ?? asked.value)
const gone = computed(() => revokeOpen.value && !busy.value && nowOf(asked.value) === undefined)
const expired = computed(() => revoking.value !== undefined && keyState(revoking.value, now.value.getTime()) === 'expired')
/** With its start where another one has the same name. */
const revokingName = computed(() => (revoking.value ? nameOf(revoking.value, rows.value) : ''))
/** Read out with the title. */
const consequence = computed(() => {
  const key = revoking.value
  if (!key || gone.value) return undefined
  return expired.value ? t('ui.removeKeyHint', { date: formatDate(key.expiresAt!, locale.value) }) : `${usedExactly(key)}. ${t('ui.revokeHint')}`
})
const { submit, busy, error, clear } = useSubmit(async () => {
  if (revoking.value) await connection.value.call(props.revoke, { id: revoking.value.id }, undefined)
  revokeOpen.value = false
})
function ask(key: ApiKeyRow): void {
  clear()
  asked.value = key
  revokeOpen.value = true
}

// Another identity or an ended connection: a revoke asked for under the old one must not run under the new one.
forgetWhenGone(connection, () => {
  revokeOpen.value = false
  asked.value = undefined
})
</script>

<template>
  <section class="ui-api-key-manager">
    <header class="ui-api-key-manager__head" :data-bare="none || undefined">
      <!-- Without a key the empty state is the heading people see. -->
      <h2 class="ui-api-key-manager__title" :class="{ 'ui-visually-hidden': none }">{{ title ?? t('ui.apiKeys') }}</h2>
      <Button v-if="rows.length > 0" @click="make()">
        <template #icon><Icon name="plus" /></template>{{ t('ui.newApiKey') }}
      </Button>
    </header>
    <div class="ui-api-key-manager__main">
      <Banner v-if="failure !== undefined && rows.length > 0" variant="danger">
        {{ errorText(failure, t) }}
        <template #action><Button size="sm" :loading="trying" @click="list.retry()">{{ t('ui.retry') }}</Button></template>
      </Banner>
      <EmptyState v-else-if="list.error.value" kind="failed" :title="t('ui.keysFailed')" :description="errorText(list.error.value, t)">
        <template #action><Button @click="list.retry()">{{ t('ui.retry') }}</Button></template>
      </EmptyState>
      <Skeleton v-if="!list.error.value || rows.length > 0" :loading="list.loading.value && rows.length === 0">
        <template #shape>
          <div class="ui-api-key-manager__box">
            <div v-for="row in 3" :key="row" class="ui-api-key-manager__key">
              <div class="ui-api-key-manager__who"><Skeleton class="ui-api-key-manager__name" :width="`${6 + 2 * row}rem`" /><Skeleton width="7rem" /></div>
              <Skeleton class="ui-api-key-manager__may" :width="`${13 - 2 * row}rem`" />
              <div class="ui-api-key-manager__when"><Skeleton width="9rem" /><Skeleton width="8rem" /></div>
              <span class="ui-api-key-manager__act" />
            </div>
          </div>
        </template>
        <EmptyState v-if="none" kind="first-use" :title="t('ui.noApiKeys')" :description="t('ui.noApiKeysHint')">
          <template #action><Button variant="primary" @click="make()">{{ t('ui.newApiKey') }}</Button></template>
        </EmptyState>
        <TransitionGroup v-else v-within="isOwn()" tag="ul" name="ui-list" :css="isOwn()" class="ui-api-key-manager__box ui-api-key-manager__list" @before-leave="(row) => row.setAttribute('inert', '')">
          <li v-for="key in rows" :key="key.id" class="ui-api-key-manager__key" :class="{ 'ui-api-key-manager__key--fresh': key.id === fresh }">
            <div class="ui-api-key-manager__who">
              <h3 class="ui-api-key-manager__name">{{ key.name }}</h3>
              <code class="ui-api-key-manager__prefix" dir="ltr">{{ key.prefix }}…</code>
            </div>
            <p class="ui-api-key-manager__may">{{ labelsOf(key) || t('ui.keyMayNothing') }}</p>
            <p class="ui-api-key-manager__when">
              <span :title="key.lastUsedAt ? formatDateTime(key.lastUsedAt, locale) : undefined">{{ usedText(key) }}</span>
              <span v-if="key.state === 'active'">{{ endText(key) }}</span>
              <span v-else class="ui-api-key-manager__ends">
                <Badge :variant="key.state === 'expired' ? 'danger' : 'warning'" size="sm" :plain="false" :title="formatDateTime(key.expiresAt!, locale)">{{ key.state === 'expired' ? t('ui.expiredOn', { date: formatDate(key.expiresAt!, locale) }) : t('ui.expiresAge', { age: formatAge(key.expiresAt!, locale, now) }) }}</Badge>
                <button type="button" class="ui-api-key-manager__replace" :aria-label="t('ui.replaceKey', { name: nameOf(key, rows) })" @click="make(key)">{{ t('ui.replace') }}</button>
              </span>
            </p>
            <Button class="ui-api-key-manager__act" variant="ghost" size="sm" :data-action="revoke.name" :data-key="key.id" :label="t(key.state === 'expired' ? 'ui.removeFile' : 'ui.revokeNamed', { name: nameOf(key, rows) })" @click="ask(key)">{{ t(key.state === 'expired' ? 'ui.remove' : 'ui.revoke') }}</Button>
          </li>
        </TransitionGroup>
      </Skeleton>
    </div>

    <ApiKeyCreate v-model="creating" :create="create" :scopes="scopes" :expiry-days="expiryDays" :like="replacing" :old="nowOf(replacing)" :gone="madeGone" @created="made = $event" @close="fresh = made" />

    <Dialog v-model="revokeOpen" variant="danger" size="sm" :title="t(expired ? 'ui.removeKey' : 'ui.revokeKey', { name: revokingName })" :description="consequence" :busy="busy" :error="error">
      <p v-if="gone" role="alert">{{ t('ui.keyGone') }}</p>
      <template v-else-if="revoking">
        <!-- The start of the key is the one thing no two of them share. Not a second time where the title has it. -->
        <p v-if="!expired || revokingName === revoking.name" class="ui-api-key-manager__which"><code v-if="revokingName === revoking.name" class="ui-api-key-manager__prefix" dir="ltr">{{ revoking.prefix }}…</code><span v-if="!expired">{{ endText(revoking) }}</span></p>
      </template>
      <template #actions="{ close }">
        <Button @click="close">{{ t(gone ? 'ui.close' : 'ui.cancel') }}</Button>
        <Button v-if="!gone" variant="danger" :data-action="revoke.name" :loading="busy" @click="submit">{{ t(expired ? 'ui.remove' : 'ui.revoke') }}</Button>
      </template>
    </Dialog>
  </section>
</template>

<style scoped>
.ui-api-key-manager { display: flex; flex-direction: column; gap: var(--ui-space-4); }
/* How wide the keys are decides whether they have columns. */
.ui-api-key-manager__main { container-type: inline-size; display: grid; gap: var(--ui-space-4); min-width: 0; }
.ui-api-key-manager__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3); min-height: var(--ui-control-h); }
.ui-api-key-manager__head[data-bare] { display: contents; }
.ui-api-key-manager__title { font-size: var(--ui-text-lg); }
.ui-api-key-manager__box { margin: 0; padding: 0; background: var(--ui-card-ground); border: var(--ui-border-width) solid var(--ui-card-line); border-radius: var(--ui-radius-card); box-shadow: var(--ui-card-shadow); list-style: none; overflow: clip; }
.ui-api-key-manager__list { position: relative; }
.ui-api-key-manager__key { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-1) var(--ui-space-4); width: 100%; padding: var(--ui-space-3) var(--ui-card-p); font-size: var(--ui-text-sm); }
.ui-api-key-manager__key + .ui-api-key-manager__key { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
/* In a look whose cards are sections the keys stand on the page, on the edge of the title. */
@container style(--ui-card-box: 0) {
  .ui-api-key-manager__box { background: none; border-width: 0; border-radius: 0; overflow: visible; }
  .ui-api-key-manager__key { padding-inline: 0; }
}
/* In one with its titles in a margin this one stands there too, over its Button, as in a Card. */
@container style(--ui-card-title: beside) {
  .ui-api-key-manager { flex-flow: row wrap; align-items: flex-start; column-gap: var(--ui-space-8); }
  .ui-api-key-manager__head { flex: 1 1 var(--ui-card-title-w); }
  .ui-api-key-manager__title { flex: 1 1 10.5rem; font-size: var(--ui-text-md); }
  .ui-api-key-manager__main { flex: 999 1 22rem; }
  .ui-api-key-manager__key:first-child { padding-block-start: 0; }
}
.ui-api-key-manager__who { display: flex; flex-flow: column; align-items: flex-start; gap: calc(var(--ui-space-1) / 2); min-width: 0; }
.ui-api-key-manager__name { min-width: 0; font-family: inherit; font-size: var(--ui-text-md); font-weight: var(--ui-weight-medium); overflow-wrap: anywhere; }
.ui-api-key-manager__prefix { color: var(--ui-muted); white-space: nowrap; }
/* On the edge of the question, which stands beside the mark. */
.ui-api-key-manager__which { display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-4); margin-block-end: var(--ui-space-2); margin-inline-start: calc(var(--ui-icon-md) + var(--ui-space-3)); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-api-key-manager__may, .ui-api-key-manager__when { grid-column: 1 / -1; color: var(--ui-ink-2); overflow-wrap: anywhere; }
.ui-api-key-manager__when { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-4); }
.ui-api-key-manager__ends { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0 var(--ui-space-2); }
.ui-api-key-manager__replace { min-height: 1.5rem; margin-block: calc((1lh - 1.5rem) / 2); padding: 0; background: none; border: 0; border-radius: var(--ui-radius-sm); color: var(--ui-link); font: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
@media (pointer: coarse) {
  .ui-api-key-manager__replace { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); }
}
.ui-api-key-manager__act { grid-column: 2; grid-row: 1; margin-inline-end: calc(-1 * var(--ui-space-3)); }
/* Large type on a small screen: the Button goes under the words, which need the whole width. */
@container (max-width: 17rem) {
  .ui-api-key-manager__key { grid-template-columns: minmax(0, 1fr); }
  .ui-api-key-manager__act { grid-area: auto; justify-self: start; margin-inline: calc(-1 * var(--ui-space-3)) 0; }
}
/* Room for columns: what the keys may do and when they were used stand under each other. */
@container (min-width: 44rem) {
  .ui-api-key-manager__key { grid-template-columns: minmax(0, 3fr) minmax(0, 3fr) minmax(0, 2.5fr) minmax(4.75rem, auto); }
  .ui-api-key-manager__when { flex-flow: column; align-items: flex-start; gap: calc(var(--ui-space-1) / 2); }
  .ui-api-key-manager__may, .ui-api-key-manager__when { grid-column: auto; }
  .ui-api-key-manager__act { grid-column: 4; justify-self: end; }
}
.ui-api-key-manager__key--fresh { animation: ui-changed calc(2 * var(--ui-duration-slow)) var(--ui-ease); }
</style>
