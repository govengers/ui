<script setup lang="ts">
// DevLogin: the development users of govengers/auth's dev login provider, one press each signs in
// (D58). Development only: the page imports it behind `import.meta.env.DEV` so production bundles
// never carry it, and it renders nothing when the server has no dev login (no users). It looks like a
// tool on the page and not like a part of the product: dashed, on the bare ground.
import { computed, nextTick, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import Kbd from '../../Kbd/Kbd.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { goOnAt, stillWaiting } from '../../focus'
import { fold } from '../../listbox'
import type { DevUser } from '../../session'

const props = defineProps<{
  /** session.devUsers: GET /auth/dev/users, [] without a dev login. */
  users: () => Promise<DevUser[]>
  /** session.devLogin plus the navigation. */
  login: (id: string) => Promise<void>
}>()

const { t } = useI18n()
const id = useId()
const list = ref<DevUser[]>()
const loading = ref(false)
/** What a developer wants to read as it is: the route and its answer. */
const loadError = ref<string>()
const signingIn = ref<string>()
const refused = ref<{ user: DevUser; why: string }>()
const root = useTemplateRef<HTMLElement>('root')

const textOf = (failure: unknown): string => (failure instanceof Error && failure.message) || String(failure)

async function load(): Promise<void> {
  loading.value = true
  try {
    list.value = await props.users()
    loadError.value = undefined
  } catch (failure) {
    loadError.value = textOf(failure)
  } finally {
    loading.value = false
  }
}
onMounted(load)
/** Its Button goes with the failure: the keyboard goes on in what came. */
async function retry(): Promise<void> {
  const waits = stillWaiting()
  await load()
  await nextTick()
  if (waits() && loadError.value === undefined) goOnAt(root.value)
}

// The one of the last time stands first: signing in again after every restart is what this is for.
const key = 'ui.dev-login-last'
const last = ((): string | null => {
  try { return localStorage.getItem(key) } catch { return null }
})()
/** More than one look finds: a field to filter, and the list scrolls. */
const many = computed(() => (list.value?.length ?? 0) > 8)
const wanted = ref('')
/** What tells two of one name apart: their ids. */
const apart = ({ id, name }: DevUser): string | false => list.value!.filter((user) => user.name === name).length > 1 && id
const about = (user: DevUser): string => [user.description, apart(user)].filter(Boolean).join(', ')
/** As it is said where the row is not in sight. */
const named = (user: DevUser): string => [user.name, apart(user)].filter(Boolean).join(', ')
const shown = computed(() => {
  const words = fold(wanted.value).split(/\s+/).filter(Boolean)
  const has = (text: string): boolean => words.every((word) => fold(text).includes(word))
  // Who is called that stands before who is only described so: Enter takes the first.
  const rank = ({ id, name }: DevUser): number => (has(`${name} ${id}`) ? 0 : 1)
  return (list.value ?? [])
    .filter(({ id, name, description }) => has(`${name} ${description ?? ''} ${id}`))
    .sort((a, b) => rank(a) - rank(b) || Number(b.id === last) - Number(a.id === last))
})
const rows = useTemplateRef<HTMLElement>('rows')
// Another question: the last refusal is no answer to it, and the best match is at the top.
watch(wanted, () => {
  refused.value = undefined
  rows.value?.scrollTo?.(0, 0)
})
/** The one that Enter in the filter signs in. Its row says so. */
const next = computed(() => (wanted.value.trim() && signingIn.value === undefined ? shown.value[0] : undefined))
function enter(event: KeyboardEvent): void {
  // The end of a composition, and a key that is held down, choose nobody.
  if (event.key !== 'Enter' || event.isComposing) return
  event.preventDefault()
  if (event.repeat) return
  // Scrolled away: whoever presses Enter sees first who it is.
  const [row, list] = [rows.value?.querySelector('button')?.getBoundingClientRect(), rows.value?.getBoundingClientRect()]
  if (row && list && row.top < list.top - 1) return rows.value?.scrollTo(0, 0)
  void pick(next.value)
}

async function pick(user: DevUser | undefined): Promise<void> {
  if (user === undefined || signingIn.value !== undefined) return
  signingIn.value = user.id
  refused.value = undefined
  try {
    await props.login(user.id)
    try { localStorage.setItem(key, user.id) } catch { /* it is a convenience */ }
  } catch (failure) {
    refused.value = { user, why: textOf(failure) }
  } finally {
    signingIn.value = undefined
  }
}
</script>

<template>
  <section v-if="list === undefined || list.length > 0" ref="root" class="ui-dev-login" :aria-labelledby="id">
    <header class="ui-dev-login__head">
      <Icon name="wrench" />
      <h2 :id="id" class="ui-dev-login__title">{{ t('ui.devLogin') }}</h2>
      <p class="ui-dev-login__hint">{{ t('ui.devLoginHint') }}</p>
    </header>
    <div v-if="loadError !== undefined" class="ui-dev-login__failed" role="alert">
      <p>{{ t('ui.devLoginFailed') }}</p>
      <code>{{ loadError }}</code>
      <Button size="sm" :loading="loading" @click="retry">{{ t('ui.retry') }}</Button>
    </div>
    <Skeleton v-else :loading="list === undefined">
      <template #shape>
        <div v-for="row in 3" :key="row" class="ui-dev-login__user">
          <Skeleton shape="circle" width="1.75rem" />
          <span class="ui-dev-login__who"><Skeleton :width="`${10 - row}rem`" /><Skeleton :width="`${5 + row * 2}rem`" /></span>
        </div>
      </template>
      <Input v-if="many" v-model="wanted" class="ui-dev-login__filter" type="search" name="devUser" :aria-label="t('ui.devLoginFind', { n: list?.length })" :placeholder="t('ui.devLoginFind', { n: list?.length })" enterkeyhint="go" :readonly="signingIn !== undefined" @keydown="enter" />
      <p class="ui-visually-hidden" role="status">{{ next ? t('ui.devLoginEnter', { name: named(next) }) : '' }}</p>
      <ul ref="rows" class="ui-dev-login__list" :class="{ 'ui-fade-end': many }" :data-scrolls="many || undefined">
        <li v-for="user in shown" :key="user.id">
          <button
            type="button"
            class="ui-dev-login__user"
            data-action="devLogin"
            :data-user="user.id"
            :data-next="user.id === next?.id || undefined"
            :aria-disabled="signingIn !== undefined || undefined"
            :aria-busy="signingIn === user.id || undefined"
            :aria-label="t('ui.signInAs', { name: user.name })"
            :aria-describedby="`${id}-${user.id} ${id}-${user.id}-last ${id}-${user.id}-refused`"
            @click="pick(user)"
          >
            <Avatar :name="user.name" size="sm" aria-hidden="true" />
            <span class="ui-dev-login__who">
              <span class="ui-dev-login__name">{{ user.name }}</span>
              <span v-if="about(user)" :id="`${id}-${user.id}`" class="ui-dev-login__description">{{ about(user) }}</span>
            </span>
            <Icon v-if="signingIn === user.id" name="loader-circle" busy class="ui-dev-login__end" />
            <Kbd v-else-if="user.id === next?.id" keys="enter" hint class="ui-dev-login__end" />
            <span v-else-if="user.id === last" :id="`${id}-${user.id}-last`" class="ui-dev-login__end">{{ t('ui.loginLast') }}</span>
          </button>
        </li>
      </ul>
      <!-- Under the list: the row keeps what tells it from the others, and no row slides under the pointer. -->
      <p v-if="refused" :id="`${id}-${refused.user.id}-refused`" class="ui-dev-login__refused" role="alert"><strong>{{ named(refused.user) }}</strong> <code>{{ refused.why }}</code></p>
      <p v-if="shown.length === 0" class="ui-dev-login__none" role="status">{{ t('ui.noOptionFor', { text: wanted.trim() }) }}</p>
    </Skeleton>
  </section>
</template>

<style scoped>
/* A width of its own: it does not change while the filter takes rows away. */
.ui-dev-login { width: 26rem; max-width: 100%; border: var(--ui-border-width) dashed var(--ui-border-strong); border-radius: var(--ui-radius-card); overflow: clip; }
.ui-dev-login__head { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: var(--ui-space-1) var(--ui-space-2); padding: var(--ui-space-3) var(--ui-space-4); color: var(--ui-muted); }
.ui-dev-login__title { min-width: 0; color: var(--ui-ink); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.ui-dev-login__hint { grid-column: 1 / -1; font-size: var(--ui-text-xs); line-height: var(--ui-leading); text-wrap: pretty; }
.ui-dev-login__failed { display: grid; justify-items: start; gap: var(--ui-space-2); padding: 0 var(--ui-space-4) var(--ui-space-4); font-size: var(--ui-text-sm); }
.ui-dev-login__failed code { max-width: 100%; color: var(--ui-ink-2); overflow-wrap: anywhere; }
.ui-dev-login__filter { width: auto; margin: 0 var(--ui-space-4) var(--ui-space-3); }
.ui-dev-login__list { margin: 0; padding: 0; list-style: none; }
.ui-dev-login__list[data-scrolls] { max-height: 24rem; overflow-y: auto; overscroll-behavior: contain; border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-dev-login__user {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  width: 100%;
  min-height: max(var(--ui-touch-min), 3rem);
  padding: var(--ui-space-2) var(--ui-space-4);
  border: 0;
  border-block-start: var(--ui-border-width) solid var(--ui-divider);
  background: none;
  color: var(--ui-ink);
  font: inherit;
  font-size: var(--ui-text-sm);
  text-align: start;
  transition: background-color var(--ui-duration-fast) var(--ui-ease);
}
.ui-dev-login__list[data-scrolls] > li:first-child > .ui-dev-login__user { border-block-start-color: transparent; }
/* The one that Enter takes: under a finger its row has no key to show. */
.ui-dev-login__user[data-next] { background: var(--ui-surface-2); }
@media (hover: hover) {
  .ui-dev-login__user:is(button):hover:not([aria-disabled]) { background: var(--ui-surface-2); }
}
.ui-dev-login__user:active:is(button):not([aria-disabled]) { background: var(--ui-surface-3); transition: none; }
.ui-dev-login__user:focus-visible { outline-offset: -2px; }
/* One is on the way in: it keeps its ink, the others wait. What is on them pales, not the ring around them. */
.ui-dev-login__user[aria-disabled] { cursor: progress; }
.ui-dev-login__user > * { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-dev-login__user[aria-disabled]:not([aria-busy]) > * { opacity: var(--ui-disabled-opacity); }
.ui-dev-login__who { display: grid; flex: 1; min-width: 0; line-height: var(--ui-leading-tight); gap: var(--ui-space-1) var(--ui-space-3); }
.ui-dev-login__name { font-weight: var(--ui-weight-medium); overflow-wrap: anywhere; }
.ui-dev-login__description { color: var(--ui-muted); overflow-wrap: anywhere; text-wrap: pretty; }
.ui-dev-login__refused { display: grid; gap: var(--ui-space-1); padding: var(--ui-space-3) var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-danger); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.ui-dev-login__refused strong { font-weight: var(--ui-weight-medium); }
.ui-dev-login__end { flex: none; color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-dev-login__none { padding: var(--ui-space-3) var(--ui-space-4) var(--ui-space-4); color: var(--ui-muted); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
</style>
