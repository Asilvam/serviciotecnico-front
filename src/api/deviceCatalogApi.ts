import { loadCatalogPages } from './catalogPagination.ts'
import { apiClient } from './apiClient.ts'
import type {
  CatalogBrand,
  CatalogModel,
  CatalogPage,
} from '../types/deviceCatalog.ts'
function query(values: Record<string, string | undefined>) {
  return new URLSearchParams(
    Object.entries(values).filter((entry): entry is [string, string] =>
      Boolean(entry[1]),
    ),
  ).toString()
}
function catalogPages<T extends { id: string }>(
  path: (cursor?: string) => string,
  after?: string,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<CatalogPage<T>> {
  return loadCatalogPages<T>(
    cursor => apiClient.get<CatalogPage<T>>(path(cursor), {
      loading: 'silent',
      signal,
      bypassCache,
      cacheTtlMs: 60 * 60 * 1000,
    }),
    after,
    signal,
  )
}

export const deviceCatalogApi = {
  async brands(
    q = '',
    after?: string,
    signal?: AbortSignal,
    bypassCache = false,
  ): Promise<CatalogPage<CatalogBrand>> {
    const result = await catalogPages<CatalogBrand>(
      cursor => `/device-catalog/brands?${query({ q, after: cursor })}&limit=50`,
      after, signal, bypassCache,
    )
    return {
      ...result,
      items: result.items.map((item) => ({
        ...item,
        name: item.name.toLocaleUpperCase('es'),
      })),
    }
  },
  models(brandId: string, q = '', after?: string, signal?: AbortSignal, bypassCache = false) {
    return catalogPages<CatalogModel>(
      cursor => `/device-catalog/models?${query({ brandId, q, after: cursor })}&limit=50`,
      after, signal, bypassCache,
    )
  },
}
