// Whether the site has a page at an address: a part that is not there yet, or not in this build, is
// not linked.
import { useRouter } from 'vue-router'

export function useReach(): (to: string) => boolean {
  const router = useRouter()
  return (to) => router.resolve(to).name !== 'missing'
}
