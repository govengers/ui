// The reasons somebody has begun to write for sending an order back, by the order and when it was asked for. They
// belong to the application and not to a page: whoever looks at another order first comes back to them.
import { reactive } from 'vue'
import { kept } from '../kept'

export const useWritten = kept(() => reactive<Record<string, string>>({}))
