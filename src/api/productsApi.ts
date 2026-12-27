import { apiClient, type RequestOptions } from './apiClient.ts'
import type { Product, ProductPayload } from '../types/products.ts'

export const productsApi = {
  list(options: RequestOptions = {}) {
    return apiClient.get<Product[]>('/products', options)
  },
  create(payload: ProductPayload) {
    return apiClient.post<Product>('/products', payload, { loading: 'silent' })
  },
  update(id: string, payload: Partial<ProductPayload>) {
    return apiClient.patch<Product>(`/products/${id}`, payload, { loading: 'silent' })
  },
  remove(id: string) {
    return apiClient.delete<void>(`/products/${id}`)
  },
}
