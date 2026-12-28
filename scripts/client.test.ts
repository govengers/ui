import { expect, test } from 'bun:test'
import { clientImports } from './client'

test('each name comes from the file the generator of livewire puts it into', () => {
  expect(clientImports("import { calls, live, type CreateOrder, type Order, type OrdersFilter, type OrdersListQuery } from '@/api/api'")).toBe([
    "import { calls, live, type OrdersListQuery } from '@/api/api'",
    "import type { OrdersFilter } from '@/api/filters'",
    "import type { CreateOrder, Order } from '@/api/types'",
  ].join('\n'))
  expect(clientImports("import type { Order } from '@/api/api'")).toBe("import type { Order } from '@/api/types'")
  expect(clientImports("import { live } from '@/api/api'")).toBe("import { live } from '@/api/api'")
  expect(clientImports("import { useLive } from '@/api/vue'")).toBe("import { useLive } from '@/api/vue'")
})
