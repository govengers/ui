<script setup lang="ts">
// The end of a request: the yes that says what it does, the ways in between, the no with its reason. It
// stays in sight while the request scrolls. No key says yes, and nothing here is ever "recommended".
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { reasons } from '../commands/desk'
import type { Request } from '../model'
import { useWords } from '../parts/words'
import { offersOf, type Offer } from './answers'

const props = defineProps<{ request: Request; busy: boolean; error: { text: string; at?: string | undefined } | null }>()
const emit = defineEmits<{ decide: [answer: string, given: { reason?: string; text?: string }]; mail: []; ask: [] }>()
const { t } = useI18n()
const { euro } = useWords()

const offers = computed(() => offersOf(props.request, euro))
/** What stands open over the buttons: the reason for a no, or the comment for a review. */
const open = ref<'reason' | 'comment' | null>(null)
const reason = ref<string>('')
const own = ref('')
const comment = ref('')
const panel = useTemplateRef<HTMLElement>('panel')
const file = useTemplateRef<HTMLInputElement>('file')
watch(() => props.request.id, () => { open.value = null; reason.value = ''; own.value = ''; comment.value = '' })

async function show(what: typeof open.value): Promise<void> {
  open.value = what
  await nextTick()
  panel.value?.querySelector<HTMLElement>('input, textarea')?.focus()
}
function take(offer: Offer): void {
  if (offer.asks === 'mail') emit('mail')
  else if (offer.asks === 'comment') void show('comment')
  else if (offer.asks === 'file') file.value?.click()
  else emit('decide', offer.answer, {})
}
function decline(): void {
  emit('decide', 'decline', { reason: reason.value === 'other' ? own.value : reason.value === '' ? '' : t(`agents.desk.reasons.${reason.value}`) })
}
/** An error that belongs to a field or a line stands there, not here. */
const said = computed(() => (props.error !== null && (props.error.at === undefined || (props.error.at === 'reason' && open.value !== 'reason')) ? props.error.text : ''))
</script>

<template>
  <footer class="bar">
    <form v-if="open === 'reason'" ref="panel" class="panel" novalidate @submit.prevent="decline">
      <Field :label="t('agents.desk.reasons.title')" group :error="error?.at === 'reason' ? error.text : undefined">
        <RadioGroup v-model="reason" class="reasons" name="reason" :options="reasons.map((value) => ({ value, label: t(`agents.desk.reasons.${value}`) }))" />
      </Field>
      <Field v-if="reason === 'other'" :label="t('agents.desk.reasons.own')" hide-label><Input v-model="own" name="own" :placeholder="t('agents.desk.reasons.own')" /></Field>
      <div class="buttons">
        <Button type="submit" data-action="decideRequest" :loading="busy">{{ t('agents.desk.act.decline') }}</Button>
        <Button variant="ghost" @click="open = null">{{ t('agents.desk.act.cancel') }}</Button>
      </div>
    </form>
    <form v-else-if="open === 'comment'" ref="panel" class="panel" novalidate @submit.prevent="emit('decide', 'changes', { text: comment })">
      <Field :label="t('agents.desk.review.comment')" :error="error?.at === 'comment' ? error.text : undefined"><Textarea v-model="comment" name="comment" :rows="2" /></Field>
      <div class="buttons">
        <Button type="submit" data-action="decideRequest" :loading="busy">{{ t('agents.desk.act.sendBack') }}</Button>
        <Button variant="ghost" @click="open = null">{{ t('agents.desk.act.cancel') }}</Button>
      </div>
    </form>
    <template v-else>
      <p v-if="said" class="error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ said }}</p>
      <div class="buttons">
        <Button
          v-for="(offer, place) in offers" :key="offer.answer" data-action="decideRequest" :loading="busy && place === 0"
          :variant="place > 0 ? 'secondary' : offer.danger ? 'danger' : 'primary'" @click="take(offer)"
        >{{ t(`agents.desk.act.${offer.label}`, offer.params ?? {}, offer.n ?? 1) }}</Button>
        <Button @click="show('reason')">{{ t('agents.desk.act.decline') }}</Button>
        <Button class="ask" variant="ghost" @click="emit('ask')"><template #icon><Icon name="message-square" /></template>{{ t('agents.desk.act.ask') }}</Button>
      </div>
      <input ref="file" type="file" accept="image/*,application/pdf" hidden @change="emit('decide', 'upload', {})">
    </template>
  </footer>
</template>

<style scoped>
.bar { padding: var(--ui-space-3) var(--desk-gutter); background: var(--ui-surface); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.ask { margin-inline-start: auto; }
.panel { display: grid; gap: var(--ui-space-3); max-inline-size: 40rem; padding-block: var(--ui-space-1); }
.error { margin: 0 0 var(--ui-space-2); display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-danger); font-size: var(--ui-text-sm); }
@container (max-width: 34rem) {
  .buttons > :first-child { flex: 1 1 100%; }
  .buttons > * { flex: 1 1 auto; }
  /* On a phone the bar holds the decision alone; the question stands at the top of the request. */
  .buttons > .ask { display: none; }
}
</style>
