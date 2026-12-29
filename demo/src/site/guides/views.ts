// The views of the starter application a look is judged by, and the one in the address.
import { computed, type ComputedRef, type WritableComputedRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'

export const views = [
  { value: 'home', label: 'Start page', path: '/' },
  { value: 'list', label: 'List', path: '/customers' },
  { value: 'record', label: 'Record', path: '/customers/cus-001' },
  { value: 'settings', label: 'Settings', path: '/settings' },
  { value: 'sign-in', label: 'Sign-in', path: '/login' },
] as const

/** Replaced, never pushed: comparing eight looks on five views must not cost forty steps back. */
export function useViews(): { view: WritableComputedRef<string>; path: ComputedRef<string> } {
  const route = useRoute()
  const router = useRouter()
  const view = computed({
    get: () => views.find(({ value }) => value === route.query['view'])?.value ?? 'home',
    set: (value: string) => void router.replace({ query: { ...route.query, view: value === 'home' ? undefined : value } }),
  })
  return { view, path: computed(() => views.find(({ value }) => value === view.value)!.path) }
}
