<script setup lang="ts">
import { defineComponent, onBeforeUnmount, provide, shallowRef } from 'vue'
import { createLivePair } from '@/api/runtime'
import { livePairKey } from '@/api/vue'
import { calls, live } from '@/fake/api'
import { createFakeEngine, type Showing } from '@/fake/engine'
import { starter } from '@/fake/starter'
import ApiKeyManager from './ApiKeyManager.vue'
import type { ApiKeyScope } from './apiKeys'

const scopes: ApiKeyScope[] = [
  { value: 'customers:read', label: 'Read customers' },
  { value: 'customers:write', label: 'Change customers', description: 'Create, edit and delete them.' },
  { value: 'orders:read', label: 'Read orders' },
  { value: 'orders:write', label: 'Place and cancel orders' },
]
const own = { target: live.apiKeys, create: calls.createApiKey, revoke: calls.revokeApiKey, scopes }

/** A server of its own around the piece: one that has nothing yet, one that cannot be read. */
const Server = defineComponent({
  props: { showing: { type: String as () => Showing, required: true } },
  setup({ showing }, { slots }) {
    const engine = createFakeEngine(starter)
    engine.show(showing)
    const pair = createLivePair({ identity: () => 'demo:linnea', client: { baseURL: '/api/v1', fetch: engine.fetch }, connection: { url: 'ws://fake/api/v1/socket', WebSocket: engine.WebSocket } })
    provide(livePairKey, shallowRef(pair))
    onBeforeUnmount(() => pair.end())
    return () => slots['default']?.()
  },
})
</script>

<template>
  <section>
    <h2>The keys of one person</h2>
    <ApiKeyManager :target="live.apiKeys" :create="calls.createApiKey" :revoke="calls.revokeApiKey" :scopes="scopes" />
  </section>
  <section>
    <h2>Nobody made one yet</h2>
    <Server showing="empty"><ApiKeyManager v-bind="own" /></Server>
  </section>
  <section>
    <h2>They cannot be read</h2>
    <Server showing="error"><ApiKeyManager v-bind="own" /></Server>
  </section>
  <section>
    <h2>They are on their way</h2>
    <Server showing="loading"><ApiKeyManager v-bind="own" /></Server>
  </section>
</template>
