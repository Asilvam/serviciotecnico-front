import { useFormDialog } from '../ui/dialogFocus.ts'
import AdminListToolbar from '../components/AdminListToolbar.tsx'
import ListLoadingState from '../components/ListLoadingState.tsx'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Swal from '../ui/alerts.ts'
import AdminLayout from '../components/AdminLayout.tsx'
import ActionIcon from '../components/ActionIcon.tsx'
import { productsApi } from '../api/productsApi.ts'
import type { Product, ProductPayload, ProductType } from '../types/products.ts'
import { getSession } from '../auth/session.ts'
import { hasCapability } from '../auth/capabilities.ts'

const emptyProduct: ProductPayload = {
  name: '',
  description: '',
  sku: '',
  price: 0,
  type: 'part',
  stock: 0,
}

const productTypeLabels: Record<ProductType, string> = {
  part: 'Repuesto',
  service: 'Servicio',
}

export default function ProductsPage() {
  const canManage = hasCapability(getSession()?.role, 'manage_products')
  const [products, setProducts] = useState<Product[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [query, setQuery] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)
  const [formState, setFormState] = useState<ProductPayload>(emptyProduct)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const isEditing = Boolean(selectedProduct)
  const [isSaving, setIsSaving] = useState(false)

  const resolveProductId = (product: Product) => product.id ?? product._id ?? ''

  const normalizePayload = useCallback(
    (state: ProductPayload) => ({
      name: state.name.trim(),
      description: state.description?.trim() || undefined,
      sku: state.sku.trim(),
      price: Number(state.price),
      type: state.type ?? 'part',
      stock: state.type === 'service' ? 0 : state.stock !== undefined ? Number(state.stock) : undefined,
    }),
    [],
  )

  const initialPayload = useMemo(() => {
    if (!selectedProduct) {
      return null
    }
    return {
      name: selectedProduct.name,
      description: selectedProduct.description ?? undefined,
      sku: selectedProduct.sku,
      price: selectedProduct.price,
      type: selectedProduct.type ?? 'part',
      stock: selectedProduct.type === 'service' ? 0 : selectedProduct.stock ?? undefined,
    }
  }, [selectedProduct])

  const isDirty = useMemo(() => {
    if (!selectedProduct || !initialPayload) {
      return false
    }
    const current = normalizePayload(formState)
    return JSON.stringify(current) !== JSON.stringify(initialPayload)
  }, [selectedProduct, initialPayload, formState, normalizePayload])

  const filteredProducts = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) {
      return products
    }
    return products.filter((product) => {
      return (
        product.name.toLowerCase().includes(normalized) ||
        product.sku.toLowerCase().includes(normalized) ||
        (product.description ?? '').toLowerCase().includes(normalized)
        || productTypeLabels[product.type ?? 'part'].toLowerCase().includes(normalized)
      )
    })
  }, [products, query])

  const loadProducts = useCallback(async () => {
    setStatus('loading')
    setErrorMessage('')
    try {
      const data = await productsApi.list({ loading: 'silent', bypassCache: true })
      setProducts(data)
      setStatus('idle')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible cargar los productos.'
      setErrorMessage(message)
      setStatus('error')
    }
  }, [])

  const openCreatePanel = () => {
    setSelectedProduct(null)
    setFormState(emptyProduct)
    setPanelOpen(true)
  }

  const openEditPanel = (product: Product) => {
    setSelectedProduct(product)
    setFormState({
      name: product.name,
      description: product.description ?? '',
      sku: product.sku,
      price: product.price,
      type: product.type ?? 'part',
      stock: product.stock ?? 0,
    })
    setPanelOpen(true)
  }

  const closePanel = useCallback(() => {
    setPanelOpen(false)
    setSelectedProduct(null)
    setFormState(emptyProduct)
  }, [])

  const dialog = useFormDialog(panelOpen, isSaving, closePanel)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSaving) return
    setIsSaving(true)
    const payload: ProductPayload = normalizePayload(formState)

    try {
      if (selectedProduct) {
        const productId = resolveProductId(selectedProduct)
        if (!productId) {
          throw new Error('No fue posible identificar el producto seleccionado.')
        }
        const updated = await productsApi.update(productId, payload)
        setProducts((prev) =>
          prev.map((item) => (resolveProductId(item) === resolveProductId(updated) ? updated : item)),
        )
        await Swal.fire({
          icon: 'success',
          title: 'Producto actualizado',
          text: 'Los datos fueron guardados correctamente.',
        })
      } else {
        const created = await productsApi.create(payload)
        setProducts((prev) => [created, ...prev])
        await Swal.fire({
          icon: 'success',
          title: 'Producto creado',
          text: 'El nuevo producto fue registrado.',
        })
      }
      closePanel()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible guardar el producto.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (product: Product) => {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Desactivar producto',
      text: `Se desactivara ${product.name}.`,
      showCancelButton: true,
      focusCancel: true,
      confirmButtonText: 'Si, desactivar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: 'var(--text-error)',
    })

    if (!result.isConfirmed) {
      return
    }

    const productId = resolveProductId(product)
    if (!productId) {
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: 'No fue posible identificar el producto.',
      })
      return
    }

    try {
      await productsApi.remove(productId)
      setProducts((prev) => prev.filter((item) => resolveProductId(item) !== productId))
      void Swal.fire({
        icon: 'success',
        title: 'Producto desactivado',
        text: 'El producto ya no aparece en la lista activa.',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible desactivar el producto.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
      })
    }
  }

  useEffect(() => {
    let cancelled = false

    const loadInitialProducts = async () => {
      try {
        const data = await productsApi.list({ loading: 'silent', bypassCache: true })
        if (cancelled) {
          return
        }
        setProducts(data)
        setStatus('idle')
      } catch (error) {
        if (cancelled) {
          return
        }
        const message = error instanceof Error ? error.message : 'No fue posible cargar los productos.'
        setErrorMessage(message)
        setStatus('error')
      }
    }

    void loadInitialProducts()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <AdminLayout
      title="Productos y servicios"
      subtitle="Catalogo, precios e inventario."
      actionLabel={canManage ? 'Nuevo producto' : undefined}
      onAction={canManage ? openCreatePanel : undefined}
    >
      <AdminListToolbar
        placeholder="Buscar nombre, SKU o descripcion…"
        value={query}
        onSearch={setQuery}
        onRefresh={loadProducts}
        disabled={status === 'loading'}
      />

      {status === 'loading' && (
        <ListLoadingState label="Cargando productos..." />
      )}

      {status === 'error' && (
        <div className="state-card state-error" role="alert">
          <p>{errorMessage}</p>
          <button className="btn btn-secondary" type="button" onClick={loadProducts}>
            Reintentar
          </button>
        </div>
      )}

      {status === 'idle' && filteredProducts.length === 0 && (
        <div className="state-card">
          <p>No hay productos activos registrados.</p>
          {canManage && <button className="btn btn-secondary" type="button" onClick={openCreatePanel}>
            Crear primer producto
          </button>}
        </div>
      )}

      {status === 'idle' && filteredProducts.length > 0 && (
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Tipo</th>
                <th>SKU</th>
                <th>Precio</th>
                <th>Stock</th>
                {canManage && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => (
                <tr key={resolveProductId(product) || product.sku}>
                  <td>
                    <div className="cell-title">{product.name}</div>
                    <span className="cell-subtitle">{product.description || 'Sin descripcion'}</span>
                  </td>
                  <td><span className={product.type === 'service' ? 'badge service-badge' : 'badge'}>{productTypeLabels[product.type ?? 'part']}</span></td>
                  <td>{product.sku}</td>
                  <td>${product.price.toLocaleString('es-CL')}</td>
                  <td className={product.type !== 'service' && !product.stock ? 'stock-empty' : undefined}>
                    {product.type === 'service' ? 'No aplica' : product.stock ?? 0}
                  </td>
                  {canManage && <td>
                    <div className="row-actions">
                      <button
                        className="btn btn-ghost btn-small btn-icon"
                        type="button"
                        onClick={() => openEditPanel(product)}
                        aria-label="Editar producto"
                        title="Editar"
                      >
                        <ActionIcon name="edit" />
                      </button>
                      <button
                        className="btn btn-secondary btn-small btn-icon"
                        type="button"
                        onClick={() => handleDelete(product)}
                        aria-label="Desactivar producto"
                        title="Desactivar"
                      >
                        <ActionIcon name="disable" />
                      </button>
                    </div>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="admin-list-count" role="status">{filteredProducts.length} {filteredProducts.length === 1 ? 'producto' : 'productos'}</div>
        </div>
      )}

      {canManage && panelOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="admin-form-title" {...dialog}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 id="admin-form-title">{selectedProduct ? 'Editar producto' : 'Nuevo producto'}</h2>
                <p>Define el tipo, precio e inventario.</p>
              </div>
              <button className="btn btn-ghost" type="button" onClick={closePanel} aria-label="Cerrar" disabled={isSaving}>×</button>
            </div>
            <form className="form-grid" onSubmit={handleSubmit}>
              <label className="field field-full">
                <span>Tipo de producto</span>
                <select
                  value={formState.type ?? 'part'}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      type: event.target.value as ProductType,
                      stock: event.target.value === 'service' ? 0 : prev.stock,
                    }))
                  }
                >
                  {Object.entries(productTypeLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Nombre</span>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(event) => setFormState((prev) => ({ ...prev, name: event.target.value }))}
                  required
                />
              </label>
              <label className="field">
                <span>SKU</span>
                <input
                  type="text"
                  value={formState.sku}
                  onChange={(event) => setFormState((prev) => ({ ...prev, sku: event.target.value }))}
                  required
                />
              </label>
              <label className="field field-full">
                <span>Descripcion</span>
                <input
                  type="text"
                  value={formState.description ?? ''}
                  onChange={(event) => setFormState((prev) => ({ ...prev, description: event.target.value }))}
                />
              </label>
              <label className="field">
                <span>Precio (CLP)</span>
                <input
                  type="number"
                  min="0"
                  value={formState.price}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, price: Number(event.target.value) }))
                  }
                  required
                />
              </label>
              {formState.type !== 'service' && <label className="field">
                <span>Stock</span>
                <input
                  type="number"
                  min="0"
                  value={formState.stock ?? 0}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, stock: Number(event.target.value) }))
                  }
                />
              </label>}
              {formState.type === 'service' && <small className="service-stock-note">Los servicios no requieren control de inventario.</small>}
              <div className="form-actions field-full">
                <small>* Campo obligatorio</small>
                <button className="btn btn-ghost" type="button" onClick={closePanel} disabled={isSaving}>
                  Cancelar
                </button>
                <button
                  className="btn btn-primary"
                  type="submit"
                  aria-disabled={isEditing && !isDirty}
                  disabled={isSaving}
                  onClick={(event) => {
                    if (isEditing && !isDirty) {
                      event.preventDefault()
                      void Swal.fire({
                        toast: true,
                        position: 'center',
                        icon: 'info',
                        title: 'No hay cambios para guardar.',
                        showConfirmButton: false,
                        timer: 2000,
                        timerProgressBar: true,
                      })
                    }
                  }}
                >
                  {isSaving && <span className="btn-spinner" aria-hidden="true" />}
                  {isSaving
                    ? 'Guardando...'
                    : selectedProduct
                      ? 'Guardar cambios'
                      : 'Crear producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
