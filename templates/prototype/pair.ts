// The connection every live read runs over, here to the server in the browser (src/mock/engine.ts).
import { shallowRef } from 'vue'
import { world } from '../mock/data'
import { createFakeEngine } from '../mock/engine'
import { createLivePair } from './runtime'

export const server = createFakeEngine(world)

export const pair = shallowRef(createLivePair({
  identity: () => server.context.user,
  client: { baseURL: '/api/v1', fetch: server.fetch },
  connection: { url: 'ws://mock/api/v1/socket', WebSocket: server.WebSocket },
}))
