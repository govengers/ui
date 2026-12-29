<script lang="ts">
export type MailOrder = Pick<Order, 'number' | 'customerName' | 'total' | 'currency' | 'createdAt'>
</script>

<script setup lang="ts">
// What a customer reads: the confirmation of a real order, with the name, the address, the time and the
// language as they stand in the form this moment, saved or not. The part the focused field is about is marked.
// REPLACE: the words of your own mail; they are `settings.mail.*` in messages.ts, in each language.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
// In a project: import type { Order, UpdateSettings } from '@/api/api'
import type { Order, UpdateSettings } from '@/fake/api'
import { formatCurrency } from '../../ui/format'

const props = defineProps<{
  fields: UpdateSettings
  order: MailOrder
  /** Nobody ordered yet: the order is made up, and the caption says so. */
  invented?: boolean | undefined
  /** The name of the field somebody is in. */
  about?: string | undefined
}>()

const { t, locale } = useI18n()
/** In the language of the mails, whatever the reader of this page speaks. */
const language = computed(() => props.fields.language ?? 'en')
const say = (key: string, values: Record<string, unknown> = {}): string => t(`settings.mail.${key}`, values, { locale: language.value })
/** The page may know the country, too (`en-GB`): in its own language a day stands there as everywhere on it. */
const region = computed(() => (locale.value.split('-')[0] === language.value ? locale.value : language.value))
const placed = computed(() => new Intl.DateTimeFormat(region.value, { dateStyle: 'long', ...(props.fields.timezone && { timeStyle: 'short', timeZone: props.fields.timezone }) }).format(new Date(props.order.createdAt)))
</script>

<template>
  <figure class="mail">
    <figcaption>{{ t(invented ? 'settings.mail.captionExample' : 'settings.mail.caption') }}</figcaption>
    <div class="mail__sheet" :lang="language">
      <dl class="mail__head">
        <dt>{{ say('from') }}</dt><dd><span :data-about="about === 'companyName' || undefined">{{ fields.companyName }}</span></dd>
        <dt>{{ say('replyTo') }}</dt><dd><span :data-about="about === 'supportEmail' || undefined">{{ fields.supportEmail }}</span></dd>
      </dl>
      <p class="mail__subject"><span :data-about="about === 'language' || undefined">{{ say('subject', { number: order.number }) }}</span></p>
      <p>{{ say('greeting', { name: order.customerName }) }}</p>
      <i18n-t keypath="settings.mail.body" tag="p" scope="global" :locale="language">
        <template #time><span :data-about="about === 'timezone' || undefined">{{ placed }}</span></template>
      </i18n-t>
      <p>{{ say('total', { total: formatCurrency(order.total, region, order.currency) }) }}</p>
      <p>{{ say('regards') }}<br><span :data-about="about === 'companyName' || undefined">{{ fields.companyName }}</span></p>
    </div>
  </figure>
</template>

<style scoped>
.mail { display: flex; flex-direction: column; gap: var(--ui-space-2); min-width: 0; margin: 0; }
.mail figcaption { color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* It lies on the page as a letter does, in the colours of the theme: a white sheet would outshine the form in the dark. */
.mail__sheet { display: grid; gap: var(--ui-space-3); padding: var(--ui-space-5); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); background: var(--ui-raised); color: var(--ui-ink); font-size: var(--ui-text-sm); line-height: var(--ui-leading); overflow-wrap: anywhere; }
.mail__head { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-1) var(--ui-space-3); margin: 0; padding-block-end: var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.mail__head dt { color: var(--ui-muted); }
.mail__head dd { margin: 0; }
.mail__subject { font-weight: var(--ui-weight-semibold); }
/* A text marker's stroke over what the field changes. */
.mail__sheet span { border-radius: 2px; transition: background-color var(--ui-duration-fast) var(--ui-ease), box-shadow var(--ui-duration-fast) var(--ui-ease); -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.mail__sheet [data-about]:not(:empty) { background: var(--ui-paper-mark); box-shadow: 0 0 0 2px var(--ui-paper-mark); color: var(--ui-on-paper); }
</style>
