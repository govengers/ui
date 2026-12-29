<script setup lang="ts">
// What is open in a channel, with who has to answer until when, and what was settled in it. A press leads to
// the message, in its thread when it has one.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import type { IconName } from '../../../../../../ui/Icon/icons'
import type { Standing } from '../../derive/about'
import { addressOf } from '../../places'
import { state } from '../../state'
import type { Id } from '../../types'
import { useWords } from '../../words'

const props = defineProps<{ channel: Id; rows: readonly Standing[] }>()
const { t } = useI18n()
const words = useWords()

const few = 5
const all = ref(false)
const shown = computed(() => (all.value ? props.rows : props.rows.slice(0, few)))
const icons: Record<Standing['status'], IconName> = { open: 'clock', approved: 'circle-check', declined: 'ban', told: 'flag' }
function under({ status, by, at, amount }: Standing): string {
  if (status === 'open') return [amount === undefined ? undefined : words.money(amount), t(by === state.me ? 'chat.about.yours' : 'chat.about.theirs', { name: words.who(by), time: words.by(at) })].filter(Boolean).join(', ')
  return t('chat.outcome.by', { name: words.who(by), time: words.after(at) })
}
const textOf = ({ status, text }: Standing): string => words.settled({ text, status: status === 'approved' || status === 'declined' ? status : undefined })
</script>

<template>
  <ul>
    <li v-for="row in shown" :key="row.id">
      <RouterLink :to="addressOf({ conversation: channel, thread: row.thread }, row.id)" :data-status="row.status">
        <Icon :name="icons[row.status]" size="sm" />
        <span class="lines"><span class="text">{{ textOf(row) }}</span><span class="under">{{ under(row) }}</span></span>
      </RouterLink>
    </li>
  </ul>
  <Button v-if="rows.length > few" size="sm" variant="ghost" class="more" :aria-expanded="all" @click="all = !all">{{ t(all ? 'chat.about.fewer' : 'chat.about.all') }}</Button>
</template>

<style scoped src="./rows.css"></style>
<style scoped>
/* What waits for an answer is the one line here in full weight. */
[data-status="open"] .text { font-weight: var(--ui-weight-semibold); }
.more { margin-inline-start: calc(var(--ui-icon-sm) + var(--ui-space-1)); }
</style>
