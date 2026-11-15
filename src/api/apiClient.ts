import axios, { type AxiosRequestConfig } from 'axios'
import { getSession } from '../auth/session.ts'
import { requestLoadingTitle, startLoadingAlert } from '../ui/loadingAlert.ts'

export class ApiError extends Error {
  readonly status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export type RequestOptions = {
  headers?: Record<string, string>
  requiresAuth?: boolean
  cacheTtlMs?: number
  bypassCache?: boolean
  loading?: 'dialog' | 'silent'
  signal?: AbortSignal
  onNetworkStart?: () => void
}

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_SERVER_URL || 'http://localhost:3500',
})

const finishLoadingByRequest = new WeakMap<object, () => void>()

// Interceptamos peticiones para inyectar automáticamente el Bearer token si no se desactiva
axiosInstance.interceptors.request.use(
  (config) => {
    // Si la petición tiene un flag personalizado requiresAuth en la configuración, lo leemos
    const requiresAuth = (config as AxiosRequestConfig & { requiresAuth?: boolean }).requiresAuth ?? true
    if (requiresAuth) {
      const session = getSession()
      if (session?.token) {
        config.headers.Authorization = `Bearer ${session.token}`
      }
    }
    const title = requestLoadingTitle(config.method ?? 'get', config.url ?? '')
    if (title && (config as AxiosRequestConfig & { loading?: string }).loading !== 'silent') finishLoadingByRequest.set(config, startLoadingAlert(title))
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Interceptamos respuestas para formatear el mensaje de error de forma consistente
axiosInstance.interceptors.response.use(
  (response) => {
    finishLoadingByRequest.get(response.config)?.()
    finishLoadingByRequest.delete(response.config)
    return response
  },
  (error) => {
    if (error.config) {
      finishLoadingByRequest.get(error.config)?.()
      finishLoadingByRequest.delete(error.config)
    }
    const errorBody = error.response?.data as { message?: string } | undefined
    const message = errorBody?.message ?? error.message ?? 'Ocurrio un error al procesar la solicitud.'
    return Promise.reject(new ApiError(message, error.response?.status))
  }
)

interface CacheEntry {
  data: unknown
  expiresAt: number
}

const getCache = new Map<string, CacheEntry>()
const CACHE_TTL = 30000 // 30 segundos de duración del caché

function buildCacheKey(path: string, options: RequestOptions): string {
  const explicitAuthorization = options.headers?.Authorization
  const sessionToken = options.requiresAuth === false ? undefined : getSession()?.token
  return `${explicitAuthorization ?? sessionToken ?? 'public'}::${path}`
}

function invalidateCache(path: string) {
  const segments = path.split('/').filter(Boolean)
  if (segments.length === 0) return
  const baseResource = `/${segments[0]}`

  for (const key of getCache.keys()) {
    const cachedPath = key.slice(key.indexOf('::') + 2)
    if (cachedPath.startsWith(baseResource)) {
      getCache.delete(key)
    }
  }
}

export const apiClient = {
  invalidateCache,
  async get<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const now = Date.now()
    const cacheKey = buildCacheKey(path, options)
    if (!options.bypassCache) {
      const cached = getCache.get(cacheKey)
      if (cached && cached.expiresAt > now) {
        return cached.data as T
      }
    }

    const config: AxiosRequestConfig & { requiresAuth?: boolean; loading?: 'dialog' | 'silent' } = {
      headers: options.headers,
      loading: options.loading,
      signal: options.signal,
      requiresAuth: options.requiresAuth,
    }
    options.onNetworkStart?.()
    const response = await axiosInstance.get<T>(path, config)
    getCache.set(cacheKey, { data: response.data, expiresAt: Date.now() + (options.cacheTtlMs ?? CACHE_TTL) })
    return response.data
  },

  async post<T>(path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
    invalidateCache(path)
    const config: AxiosRequestConfig & { requiresAuth?: boolean; loading?: 'dialog' | 'silent' } = {
      headers: options.headers,
      loading: options.loading,
      signal: options.signal,
      requiresAuth: options.requiresAuth,
    }
    const response = await axiosInstance.post<T>(path, body, config)
    return response.data
  },

  async patch<T>(path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
    invalidateCache(path)
    const config: AxiosRequestConfig & { requiresAuth?: boolean; loading?: 'dialog' | 'silent' } = {
      headers: options.headers,
      loading: options.loading,
      signal: options.signal,
      requiresAuth: options.requiresAuth,
    }
    const response = await axiosInstance.patch<T>(path, body, config)
    return response.data
  },

  async delete<T>(path: string, options: RequestOptions = {}): Promise<T> {
    invalidateCache(path)
    const config: AxiosRequestConfig & { requiresAuth?: boolean; loading?: 'dialog' | 'silent' } = {
      headers: options.headers,
      loading: options.loading,
      signal: options.signal,
      requiresAuth: options.requiresAuth,
    }
    const response = await axiosInstance.delete<T>(path, config)
    return response.data
  },
}
