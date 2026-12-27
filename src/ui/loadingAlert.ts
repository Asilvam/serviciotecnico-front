import Swal from './alerts.ts'

const pendingRequests = new Map<symbol, string>()
let timer: ReturnType<typeof setTimeout> | undefined
let loadingPopup: HTMLElement | null = null

/** Share one loading dialog across concurrent requests without closing other alerts. */
export function startLoadingAlert(title: string): () => void {
  const requestId = Symbol('loading-request')
  pendingRequests.set(requestId, title)

  if (loadingPopup && Swal.getPopup() === loadingPopup) {
    const heading = Swal.getTitle()
    if (heading) heading.textContent = 'Procesando…'
  } else if (!timer) {
    timer = setTimeout(() => {
      timer = undefined
      if (pendingRequests.size === 0 || Swal.isVisible()) return

      void Swal.fire({
        title: pendingRequests.size > 1 ? 'Procesando…' : pendingRequests.values().next().value ?? title,
        text: 'Espera un momento…',
        allowOutsideClick: false,
        allowEscapeKey: false,
        showConfirmButton: false,
        didOpen: popup => {
          if (popup === loadingPopup && popup === Swal.getPopup()) Swal.showLoading()
        },
      })
      loadingPopup = Swal.getPopup()
    }, 180)
  }

  return () => {
    if (!pendingRequests.delete(requestId)) return
    if (pendingRequests.size > 0) {
      if (loadingPopup && Swal.getPopup() === loadingPopup && pendingRequests.size === 1) {
        const heading = Swal.getTitle()
        if (heading) heading.textContent = pendingRequests.values().next().value ?? title
      }
      return
    }

    if (timer) {
      clearTimeout(timer)
      timer = undefined
    }
    if (loadingPopup && Swal.getPopup() === loadingPopup) Swal.close()
    loadingPopup = null
  }
}

export function requestLoadingTitle(method: string, path: string): string | undefined {
  // Print job polling already has its own continuous SweetAlert2 dialog.
  if (path.startsWith('/print-jobs/')) return undefined
  if (path === '/auth/login') return 'Iniciando sesion…'
  if (path === '/auth/profile') return 'Validando permisos…'
  if (method === 'get' && path.startsWith('/device-catalog/brands')) return 'Cargando marcas…'
  if (method === 'get' && path.startsWith('/device-catalog/models')) return 'Cargando modelos…'
  if (path.startsWith('/tracking/')) return 'Consultando estado…'
  if (/\/print(?:-80mm)?$/.test(path)) return 'Enviando impresion…'
  if (method === 'delete') return 'Eliminando…'
  if (method !== 'get') return 'Guardando…'

  const resources: Record<string, string> = {
    customers: 'clientes',
    technicians: 'tecnicos',
    products: 'productos',
    users: 'usuarios',
    'service-orders': 'ordenes de servicio',
  }
  const resource = resources[path.split('/')[1]]
  return resource ? `Cargando ${resource}…` : 'Cargando…'
}
