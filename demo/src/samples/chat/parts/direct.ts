// The way into the conversation with somebody, from their name, a search or a card. The first time it is
// made, and the server may refuse that: then it is said, and one stays where one is.
import { useRouter } from 'vue-router'
import { useAct } from '../act'
import { openDirect } from '../commands/channels'
import { addressOf } from '../places'
import type { Id } from '../types'

export function useDirect(): (person: Id) => Promise<void> {
  const router = useRouter()
  const { quietly } = useAct()
  return (person) => quietly(async () => { await router.push(addressOf({ conversation: openDirect({ people: [person] }).id })) })
}
