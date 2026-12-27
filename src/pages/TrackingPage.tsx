import { withoutAccents } from '../ui/withoutAccents.ts'
import ServiceBusinessBrand from '../components/ServiceBusinessBrand.tsx'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { trackingApi } from '../api/trackingApi.ts'
import { ApiError } from '../api/apiClient.ts'
import AppFooter from '../components/AppFooter.tsx'
import type { PublicTrackingResult } from '../types/serviceOrders.ts'
import {
  formatChileCalendarDate,
  formatChileDateTime,
} from '../utils/chileDateTime.ts'

export default function TrackingPage() {
  const { token = '' } = useParams()
  const [attempt, setAttempt] = useState(0)
  const [tracking, setTracking] = useState<PublicTrackingResult>()
  const [error, setError] = useState<{ message: string; expired: boolean; retryable: boolean }>()

  useEffect(() => {
    let active = true

    if (!token) {
      return () => {
        active = false
      }
    }

    void trackingApi
      .find(token)
      .then((result) => {
        if (active) setTracking(result)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setError({
          message:
            requestError instanceof Error
              ? requestError.message
              : 'No fue posible consultar la orden.',
          retryable: requestError instanceof ApiError && (!requestError.status || requestError.status >= 500),
          expired: requestError instanceof ApiError && requestError.status === 410,
        })
      })

    return () => {
      active = false
    }
  }, [token, attempt])

  const displayError = token
    ? error
    : {
        message: 'El enlace de seguimiento no es valido.',
        expired: false,
        retryable: false,
      }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <ServiceBusinessBrand />
        </div>
      </header>

      <main className="container main-content tracking-main">
        <section className="panel tracking-card" aria-live="polite">
          <p className="tracking-eyebrow">Seguimiento de reparacion</p>
          {!tracking && !displayError && <p>Consultando estado...</p>}

          {displayError && (
            <>
              <h1>
                {displayError.expired
                  ? 'Seguimiento expirado'
                  : displayError.retryable ? 'No se pudo consultar la orden' : 'No encontramos la orden'}
              </h1>
              <p className="api-error">{displayError.message}</p>
              {displayError.retryable && (
                <button type="button" className="btn btn-primary" onClick={() => {
                  setError(undefined)
                  setAttempt(value => value + 1)
                }}>Reintentar</button>
              )}
              <Link to="/" className="btn btn-secondary">
                Volver al inicio
              </Link>
            </>
          )}

          {tracking && (
            <>
              <div className="tracking-heading">
                <div>
                  <h1>{tracking.orderNumber}</h1>
                  <p>
                    {tracking.device.type} · {tracking.device.brand}
                    {tracking.device.model ? ` · ${tracking.device.model}` : ''}
                  </p>
                </div>
                <span className={`tracking-status status-${tracking.status}`}>
                  {withoutAccents(tracking.statusLabelEs)}
                </span>
              </div>

              <dl className="tracking-details">
                <div>
                  <dt>Entrega estimada</dt>
                  <dd>{formatChileCalendarDate(tracking.estimatedDelivery)}</dd>
                </div>
                <div>
                  <dt>Ultima actualizacion</dt>
                  <dd>{formatChileDateTime(tracking.updatedAt)}</dd>
                </div>
                {tracking.trackingExpiresAt && (
                  <div>
                    <dt>Seguimiento disponible hasta</dt>
                    <dd>{formatChileDateTime(tracking.trackingExpiresAt)}</dd>
                  </div>
                )}
              </dl>

              <p className="tracking-note">
                Conserva este enlace para volver a consultar el avance de tu reparacion.
              </p>
            </>
          )}
        </section>
      </main>

      <AppFooter />
    </div>
  )
}
