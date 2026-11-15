import { serviceOrdersApi } from './serviceOrdersApi.ts'
import { productsApi } from './productsApi.ts'
import { customersApi } from './customersApi.ts'
import { techniciansApi } from './techniciansApi.ts'
import { startLoadingAlert } from '../ui/loadingAlert.ts'

export async function loadOrderResources(isTechnician: boolean, signal?: AbortSignal, bypassCache = false) {
  let finish: (() => void) | undefined
  const options = { signal, bypassCache, loading: 'silent' as const,
    onNetworkStart: () => { finish ??= startLoadingAlert('Cargando órdenes de servicio…') },
  }
  try {
    // Wait for every request even on failure so the shared alert remains continuous.
    const results = await Promise.allSettled([
      serviceOrdersApi.list(options), productsApi.list(options),
      isTechnician ? Promise.resolve([]) : customersApi.list(options),
      isTechnician ? Promise.resolve([]) : techniciansApi.list(options),
    ] as const)
    const failure = results.find(result => result.status === 'rejected')
    if (failure?.status === 'rejected') throw failure.reason
    const [orders, products, customers, technicians] = results
    if (orders.status !== 'fulfilled' || products.status !== 'fulfilled' || customers.status !== 'fulfilled' || technicians.status !== 'fulfilled') throw new Error('No fue posible cargar las órdenes.')
    return { orders: orders.value, products: products.value, customers: customers.value, technicians: technicians.value }
  } finally { finish?.() }
}
