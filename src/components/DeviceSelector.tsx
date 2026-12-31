import SearchSelect from './SearchSelect.tsx'
import Swal from '../ui/alerts.ts'
import { useEffect, useState } from 'react'
import { deviceCatalogApi } from '../api/deviceCatalogApi.ts'
import type {
  CatalogBrand,
  CatalogModel,
  CatalogPage,
} from '../types/deviceCatalog.ts'

type Values = {
  deviceBrand: string
  deviceModel?: string | null
  deviceBrandId?: string | null
  deviceModelId?: string | null
}
type Props = Values & {
  catalogEnabled: boolean
  showRequiredError?: boolean
  disabled: boolean
  onChange: (values: Values) => void
}

function useOptions(kind: 'brand' | 'model', brandId: string, enabled: boolean) {
  const [retryRequest, setRetryRequest] = useState({ brandId, attempt: 0 })
  const attempt = retryRequest.brandId === brandId ? retryRequest.attempt : 0
  const [result, setResult] = useState<{
    key: string
    items: (CatalogBrand | CatalogModel)[]
    error: string
  }>()
  const key = `${brandId}:${attempt}`

  useEffect(() => {
    if (!enabled) return

    const request = new AbortController()
    const query = kind === 'brand'
      ? deviceCatalogApi.brands('', undefined, request.signal, attempt > 0)
      : deviceCatalogApi.models(brandId, '', undefined, request.signal, attempt > 0)

    void query.then((data: CatalogPage<CatalogBrand | CatalogModel>) => {
      if (!request.signal.aborted) setResult({ key, items: data.items, error: '' })
    }).catch(() => {
      if (!request.signal.aborted) {
        const error = kind === 'brand' ? 'No se pudieron cargar las marcas.' : 'No se pudieron cargar los modelos.'
        setResult({ key, items: [], error })
      }
    })

    return () => request.abort()
  }, [kind, brandId, enabled, key, attempt])

  const current = result?.key === key ? result : undefined
  return {
    items: current?.items ?? [],
    error: current?.error ?? '',
    loading: enabled && !current,
    retry: () => setRetryRequest({ brandId, attempt: attempt + 1 }),
  }
}

export default function DeviceSelector(props: Props) {
  const [mode, setMode] = useState<'catalog' | 'manual'>(
    props.deviceBrandId || !props.deviceBrand ? 'catalog' : 'manual',
  )
  const catalogMode = props.catalogEnabled && mode === 'catalog' && !props.disabled
  const missingBrand = props.showRequiredError && !props.disabled && !props.deviceBrand.trim()
  const brandId = props.deviceBrandId ?? ''
  const brands = useOptions('brand', '', catalogMode)
  const models = useOptions('model', brandId, catalogMode && Boolean(brandId))
  const manual = () => {
    setMode('manual')
    props.onChange({
      deviceBrand: props.deviceBrand,
      deviceModel: props.deviceModel,
      deviceBrandId: null,
      deviceModelId: null,
    })
  }

  if (!catalogMode)
    return (
      <>
        <label className="field">
          <span>Marca</span>
          <input
            value={props.deviceBrand.toLocaleUpperCase('es')}
            required
            aria-invalid={missingBrand || undefined}
            aria-describedby={missingBrand ? 'order-brand-error' : undefined}
            disabled={props.disabled}
            onChange={(e) =>
              props.onChange({
                deviceBrand: e.target.value.toLocaleUpperCase('es'),
                deviceModel: props.deviceModel,
                deviceBrandId: null,
                deviceModelId: null,
              })
            }
          />
          {missingBrand && <small id="order-brand-error" role="alert" className="field-error">Escribe la marca.</small>}
        </label>
        <label className="field">
          <span>Modelo</span>
          <input
            value={(props.deviceModel ?? '').toLocaleUpperCase('es')}
            disabled={props.disabled}
            onChange={(e) =>
              props.onChange({
                deviceBrand: props.deviceBrand,
                deviceModel: e.target.value.toLocaleUpperCase('es'),
                deviceBrandId: null,
                deviceModelId: null,
              })
            }
          />
        </label>
        {props.catalogEnabled && !props.disabled && (
          <div className="field-full device-selector-actions">
            <button
              type="button"
              className="device-selector-link"
              onClick={() => {
                setMode('catalog')
              }}
            >
              Buscar en catalogo
            </button>
          </div>
        )}
      </>
    )

  return (
    <>
      <SearchSelect
        label="Marca"
        placeholder="Selecciona una marca"
        value={brandId}
        selectedName={brandId ? props.deviceBrand : ''}
        options={brands.items}
        required
        showRequiredError={props.showRequiredError}
        loading={brands.loading}
        loadingLabel="Cargando marcas…"
        error={brands.error}
        onSelect={async (brand) => {
          if (!brand || brand.id === brandId) return
          if (props.deviceModel) {
            const result = await Swal.fire({
              icon: 'question',
              title: 'Cambiar marca',
              text: 'Se quitara el modelo anterior.',
              showCancelButton: true,
              confirmButtonText: 'Cambiar',
              cancelButtonText: 'Cancelar',
            })
            if (!result.isConfirmed) return
          }
          props.onChange({
            deviceBrand: brand.name,
            deviceBrandId: brand.id,
            deviceModel: '',
            deviceModelId: null,
          })
        }}
      />
      <SearchSelect
        key={brandId}
        numericNameOnly
        label="Modelo"
        placeholder={
          brandId ? 'Selecciona un modelo' : 'Primero elige una marca'
        }
        value={props.deviceModelId ?? ''}
        selectedName={props.deviceModel ?? ''}
        disabled={!brandId}
        loading={models.loading}
        loadingLabel="Cargando modelos…"
        error={models.error}
        options={models.items
          .filter(
            (item): item is CatalogModel =>
              'brandId' in item && item.brandId === brandId,
          )
          .map((model) => ({
            ...model,
            searchText: [
              model.name,
              ...model.variants.flatMap((variant) => [
                variant.deviceCode,
                variant.modelCode,
              ]),
            ].join(' '),
          }))}
        onSelect={(model) =>
          props.onChange({
            deviceBrand: props.deviceBrand,
            deviceBrandId: brandId,
            deviceModel: model?.name ?? '',
            deviceModelId: model?.id ?? null,
          })
        }
      />
      <div className="field-full device-selector-actions">
        <button type="button" className="device-selector-link" onClick={manual}>
          ¿No encuentras el equipo? Ingresar manualmente
        </button>
        {!!brands.error && (
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={brands.retry}
          >
            Reintentar marcas
          </button>
        )}
        {!!models.error && (
          <button type="button" className="btn btn-secondary btn-small" onClick={models.retry}>
            Reintentar modelos
          </button>
        )}
      </div>
    </>
  )
}
