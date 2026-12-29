<script setup lang="ts">
import { ref } from 'vue'
import { calls, type FeedbackReceipt } from '@/fake/api'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Toast from '../../Toast/Toast.vue'
import FeedbackCapture from './FeedbackCapture.vue'
import type { FeedbackBuffer, FeedbackEntry } from './feedback'
import customersPhone from '@/pictures/page-customers-phone.webp'
import customers from '@/pictures/page-customers.webp'

// What the page logged and asked for before somebody had enough. The buffer of main.ts collects it; here it is written down.
const entries: FeedbackEntry[] = [
  { kind: 'request', at: '2026-12-28T10:12:04.120Z', method: 'PATCH', url: 'https://roastery.example/api/v1/customers/cus-12', status: 500, error: null, ms: 412 },
  { kind: 'console', level: 'error', at: '2026-12-28T10:12:04.131Z', text: 'Saving the customer failed {"status":500,"password":"[redacted]"}\nat save (CustomerForm.vue:48)\nat submit (submit.ts:97)' },
]
const buffer: FeedbackBuffer = { entries: () => entries, push: () => undefined, clear: () => undefined, uninstall: () => undefined }

/** In a project html2canvas-pro draws the page; here it is a picture of one, as wide as the page would be. */
async function screenshot(): Promise<string> {
  const image = new Image()
  image.src = matchMedia('(max-width: 40rem)').matches ? customersPhone : customers
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  canvas.getContext('2d')?.drawImage(image, 0, 0)
  return canvas.toDataURL('image/jpeg', 0.8)
}
/** What the server answered is the number people ask for it with. */
const receipt = ({ id }: FeedbackReceipt): string => `FB-${id.slice(-4).toUpperCase()}`

const open = ref(false)
const about = ref(false)
</script>

<template>
  <div class="demo">
    <section>
      <h2>From the account menu</h2>
      <Button @click="open = true">Send feedback</Button>
      <FeedbackCapture v-model="open" :send="calls.createFeedback" :buffer="buffer" :screenshot="screenshot" :receipt="receipt" version="2.4.1" />
    </section>

    <section>
      <h2>From an error</h2>
      <Banner variant="danger" title="The customer was not saved" live="off">
        Something went wrong on our side. What you typed is still here.
        <template #action><Button size="sm" @click="about = true">Report this</Button></template>
      </Banner>
      <FeedbackCapture v-model="about" :send="calls.createFeedback" :buffer="buffer" :receipt="receipt" :prefill="{ type: 'bug', about: 'The customer was not saved (error 7F3A)' }" />
    </section>

    <section>
      <h2>On a page of its own</h2>
      <FeedbackCapture inline :send="calls.createFeedback" :buffer="buffer" :receipt="receipt" version="2.4.1" />
    </section>
    <Toast />
  </div>
</template>

<style scoped>
.demo { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h2 { margin-block-end: var(--ui-space-4); font-size: var(--ui-text-md); }
</style>
