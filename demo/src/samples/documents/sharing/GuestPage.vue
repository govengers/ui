<script setup lang="ts">
// What somebody outside sees behind a link: whose papers these are, who shares them until when, and the
// pages, read on a phone first. Until the password is right nothing is told but the name of the person.
// With `?preview=yes` whoever shares it looks through the same page, and is not counted.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive, useLiveConnection } from '@/api/vue'
import AppShell from '../../../../../ui/AppShell/AppShell.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { goOnAt } from '../../../../../ui/focus'
import { errorText } from '../../../../../ui/submit'
import { company } from '../model/people'
import { liveryOf } from '../sheets/livery'
import Mark from '../sheets/Mark.vue'
import { useWords } from '../words'
import { calls, live, type SharedContent } from '../world'
import GuestDoor from './GuestDoor.vue'
import GuestPages from './GuestPages.vue'
import { askOtherTabs } from './otherTab'

const props = defineProps<{ token: string }>()
const { t } = useI18n()
const words = useWords()
const connection = useLiveConnection()

/** To the link one came from, with the tab and the order the list had. */
const { back: before } = useRouter().options.history.state
const back = typeof before === 'string' && before.startsWith('/sharing') ? before : { name: 'sharing' }

const isPreview = useRoute().query['preview'] === 'yes'
const door = useLive(live.door, () => ({ token: props.token }))
/** The server answers this only to somebody of the house. */
const preview = isPreview ? useLive(live.preview, () => ({ token: props.token })) : undefined
const own = computed(() => preview?.data.value ?? null)
const { asked, opened: tellOpened } = isPreview ? { asked: ref(true), opened: () => undefined } : askOtherTabs(props.token)
const opened = ref<SharedContent>()
const failure = ref<unknown>()
/** What opened it, and which versions were shared then: when others are, the person says when to see them. */
let key: string | null = null
const seen = ref<string>()
const newer = computed(() => door.data.value?.state === 'open' && seen.value !== undefined && door.data.value.versions !== seen.value)

/** What is not shared any more goes at once, also while it is read; something newer waits until the person asks for it. */
const fewer = ref(false)
const many = (versions = ''): number => versions.split(',').filter(Boolean).length
watch(() => (door.data.value?.state === 'open' ? door.data.value.versions : undefined), (now) => {
  if (now === undefined || opened.value === undefined || many(now) >= many(seen.value)) return
  enter(key, true).then(() => { fewer.value = true }, (reason: unknown) => {
    opened.value = undefined
    failure.value = reason
  })
})

/** True when it opened; each time is a visit, but not to see `again` what lies open. */
async function enter(password: string | null, again = false): Promise<boolean> {
  const { open, content } = await connection.value.call(calls.openShare, { id: props.token }, { password, again })
  if (!open || content === null) return false
  const typed = password !== null && !again
  key = password
  opened.value = content
  seen.value = content.documents.map(({ version }) => version).join()
  if (!again) tellOpened()
  // The field it was typed into is gone: one goes on at the name of what is there now.
  if (typed) void nextTick(() => goOnAt(document.querySelector('[data-page="share"] h1')))
  return true
}
// Without a password it opens by itself.
function openAlone(): void {
  const found = asked.value ? door.data.value : undefined
  if (isPreview || opened.value !== undefined || found?.state !== 'open' || found.password) return
  failure.value = undefined
  enter(null).catch((reason: unknown) => { failure.value = reason })
}
watch([asked, door.data], openAlone, { immediate: true })
const broken = computed(() => door.error.value ?? preview?.error.value ?? failure.value)
/** Whatever did not answer is asked again. */
function retry(): void {
  if (door.error.value) door.retry()
  else if (preview?.error.value) preview.retry()
  else {
    failure.value = undefined
    openAlone()
  }
}

const state = computed(() => {
  const found = door.data.value
  if (broken.value) return 'failed'
  if (found === undefined || !asked.value) return 'loading'
  if (found.state !== 'open') return found.state
  if (isPreview) return own.value ? 'open' : 'loading'
  return opened.value ? 'open' : found.password ? 'locked' : 'loading'
})
const content = computed(() => (isPreview ? own.value?.content : opened.value))
const facts = computed(() => ({ person: '', company: company.name, day: '', ...(door.data.value === undefined || door.data.value.state === 'unknown' ? {} : { person: door.data.value.by, day: words.value.day(door.data.value.endedOn ?? door.data.value.ends) }) }))
</script>

<template>
  <AppShell bare layout="top" :title="company.name">
    <template #brand><span class="brand"><Mark :name="liveryOf(company.id).mark" />{{ company.name }}</span></template>
    <template v-if="own" #banners>
      <Banner wide data-stays live="off" icon="eye">
        {{ t(`documents.sharing.guest.${own.password === null ? 'preview' : 'previewPassword'}`, { who: own.forWhom, password: own.password }) }}
        <template #action><Button size="sm" :to="back">{{ t('documents.sharing.guest.back') }}</Button></template>
      </Banner>
    </template>

    <template v-else-if="state === 'open' && newer" #banners>
      <Banner wide data-stays icon="refresh-cw">
        {{ t('documents.sharing.guest.newer', facts) }}
        <template #action><Button size="sm" @click="enter(key, true)">{{ t('documents.sharing.guest.show') }}</Button></template>
      </Banner>
    </template>

    <template v-else-if="state === 'open' && fewer" #banners><Banner wide data-stays icon="file-text">{{ t('documents.sharing.guest.fewer', facts) }}</Banner></template>

    <GuestPages v-if="state === 'open' && content" :content="content" :line="t('documents.sharing.guest.from', facts)" />
    <Page v-else width="content" data-page="share" class="outside">
      <div v-if="state === 'loading'" class="waits"><Skeleton width="60%" height="2rem" /><Skeleton :lines="3" /></div>
      <GuestDoor v-else-if="state === 'locked'" :person="facts.person" :enter="enter" />
      <EmptyState v-else-if="state === 'ended'" page kind="not-found" :title="t('documents.sharing.guest.ended', facts)" :description="t('documents.sharing.guest.endedText', facts)">
        <template #action><Button :href="`mailto:${company.email}?subject=${encodeURIComponent(t('documents.sharing.guest.subject', facts))}`">{{ t('documents.sharing.guest.write', { company: company.short }) }}</Button></template>
      </EmptyState>
      <EmptyState v-else-if="state === 'unknown'" page kind="not-found" :title="t('documents.sharing.guest.unknown')" :description="t('documents.sharing.guest.unknownText')" />
      <EmptyState v-else page kind="failed" :description="errorText(broken, t)"><template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    </Page>
  </AppShell>
</template>

<style scoped>
.brand { display: inline-flex; align-items: center; gap: var(--ui-space-2); font-family: var(--ui-font-display); font-weight: 700; }
.brand :deep(.mark) { font-size: 1.5em; }
/* It is all there is: in a look whose pages are panes it goes down to the end of the screen. */
.outside { min-block-size: calc(100dvh - var(--ui-sticky-top)); padding-block-start: clamp(var(--ui-space-6), 12dvh, var(--ui-space-16)); }
.waits { display: grid; gap: var(--ui-space-4); }
</style>
