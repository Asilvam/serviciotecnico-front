import { serviceOrdersApi } from './serviceOrdersApi.ts'
import { productsApi } from './productsApi.ts'
import { customersApi } from './customersApi.ts'
import { techniciansApi } from './techniciansApi.ts'
import type { ServiceOrderListFilters } from '../types/serviceOrders.ts'

export async function loadOrderResources(
  filters: ServiceOrderListFilters & { page: number },
  isTechnician: boolean,
  signal?: AbortSignal,
  bypassCache = false,
) {
  const options = { signal, bypassCache, loading: 'silent' as const }
  const [orders, products, customers, technicians] = await Promise.allSettled([
    serviceOrdersApi.listPage(filters, options),
    productsApi.list(options),
    isTechnician ? Promise.resolve([]) : customersApi.list(options),
    isTechnician ? Promise.resolve([]) : techniciansApi.list(options),
  ] as const)

  if (orders.status === 'rejected') throw orders.reason
  if (products.status === 'rejected') throw products.reason
  if (customers.status === 'rejected') throw customers.reason
  if (technicians.status === 'rejected') throw technicians.reason
  return { orders: orders.value, products: products.value, customers: customers.value, technicians: technicians.value }
}
