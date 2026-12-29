<script setup lang="ts">
// The books could not be read again: what stood there stays, with the time it is from, and another
// try. For every view but Bank, which says it of the bank. What lies over a page says it again: a record in a
// drawer or, on a phone, in a pane.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import { books } from '../state/books'
import { readAgain, reading } from '../state/start'
import { useWords } from './words'

defineProps<{ /** `off` in a drawer: it is read out with the page, not with each record one steps to. */ live?: 'off' }>()
const { t } = useI18n()
const { time } = useWords()
const busy = ref(false)
async function again(): Promise<void> {
  busy.value = true
  await readAgain()
  busy.value = false
}
</script>

<template>
  <Banner v-if="reading === 'failed'" variant="danger" :live="live">
    {{ t('accounting.failed.read', { time: time(books.connections['bank']!.fetchedAt) }) }}
    <template #action><Button size="sm" :loading="busy" @click="again()">{{ t('ui.retry') }}</Button></template>
  </Banner>
</template>
