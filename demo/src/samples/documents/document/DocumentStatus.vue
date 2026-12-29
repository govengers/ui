<script setup lang="ts">
// Where the document stands, beside its name: whom it waits for and until when. That it is filed is
// the normal case and not said.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../../../../../ui/Badge/Badge.vue'
import type { Mark } from '../marks'
import { me } from '../model/people'
import { useWords } from '../words'
import type { DocumentData } from '../world'

const props = defineProps<{ data: DocumentData }>()
const { t } = useI18n()
const words = useWords()
const inside = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1)

const status = computed((): { text: string; tone: Mark['tone']; plain?: boolean } | undefined => {
  const { document, routes, task } = props.data
  const say = (key: string, named: Record<string, unknown> = {}): string => t(`documents.document.status.${key}`, named)
  if (document.trashedAt !== null) return undefined
  if (document.hold !== null) return { text: say('hold'), tone: 'warning' }
  const [route] = routes
  if (route?.state === 'open') return { text: say(task ? 'mine' : 'waits', { people: words.value.people(route.waiting), due: inside(words.value.due(route.due)) }), tone: route.overdue ? 'danger' : task ? 'warning' : 'info' }
  if (document.state === 'sentBack' && route !== undefined) {
    const by = route.steps.flatMap(({ people, decisions }) => decisions.filter(({ answer }) => answer === 'sentBack').map((decision) => people.find(({ id }) => id === decision.by)!)).at(-1)
    return { text: by?.id === me ? say('sentBackOwn') : say('sentBack', { person: by?.name }), tone: 'warning' }
  }
  if (document.state === 'approved') return { text: say('approved'), tone: 'neutral', plain: true }
  if (document.state === 'draft') return { text: say('draft'), tone: 'neutral' }
  if (document.state === 'incoming' || document.state === 'reading') return { text: say('incoming'), tone: 'warning' }
  return undefined
})
</script>

<template><Badge v-if="status" :variant="status.tone" :plain="status.plain">{{ status.text }}</Badge></template>
