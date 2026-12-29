<script setup lang="ts">
// The bank did not answer: the lines of last time stay, with the day and the time they are from, and
// another try. Over the list, and on a phone also in the line that lies over it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import { useBankActs } from '../../acts/bank'
import { useWords } from '../../parts/words'
import { books } from '../../state/books'
import { reading } from '../../state/start'

const { t } = useI18n()
const { date, time } = useWords()
const { fetching, fetchLines } = useBankActs()
const from = computed(() => books.connections['bank']!.fetchedAt)
</script>

<template>
  <Banner v-if="reading === 'failed'" variant="danger">
    {{ t('accounting.bank.silent', { date: date(from), time: time(from) }) }}
    <template #action><Button size="sm" :loading="fetching" @click="fetchLines()">{{ t('ui.retry') }}</Button></template>
  </Banner>
</template>
