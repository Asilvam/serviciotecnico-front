import { useEffect, useState } from 'react'
import { apiClient } from '../api/apiClient.ts'

type PrinterStatus = 'online' | 'offline' | 'unknown'
type StatusResponse = { status: PrinterStatus; agentConnected: boolean; validForMs: number }
type Reading = { key: number; printer: PrinterStatus; agent: PrinterStatus }

const agentLabels = {
  online: 'Conectado',
  offline: 'Sin conexion',
  unknown: 'Sin confirmar',
}

const printerLabels = {
  online: 'En linea',
  offline: 'Fuera de linea',
  unknown: 'Sin confirmar',
}

export default function PrinterStatusIndicator({ refreshKey }: { refreshKey: number }) {
  const [reading, setReading] = useState<Reading>()
  const current = reading?.key === refreshKey ? reading : undefined
  const printer = current?.printer ?? 'unknown'
  const agent = current?.agent ?? 'unknown'

  useEffect(() => {
    const request = new AbortController()
    const started = performance.now()
    const timeout = window.setTimeout(() => request.abort(), 12_000)
    let expiry: number | undefined
    let active = true

    const showStatus = (printer: PrinterStatus = 'unknown', agent: PrinterStatus = 'unknown') => {
      if (active) setReading({ key: refreshKey, printer, agent })
    }

    void apiClient.get<StatusResponse>('/printing/status', {
      bypassCache: true,
      loading: 'silent',
      signal: request.signal,
    }).then(report => {
      if (!active) return
      const validFor = report.validForMs - (performance.now() - started)
      if (validFor <= 0 || !Number.isFinite(validFor) || typeof report.agentConnected !== 'boolean') {
        showStatus()
        return
      }

      const printer = report.status === 'online' || report.status === 'offline' ? report.status : 'unknown'
      showStatus(report.agentConnected ? printer : 'unknown', report.agentConnected ? 'online' : 'offline')
      expiry = window.setTimeout(() => showStatus(), validFor)
    }).catch(() => showStatus()).finally(() => window.clearTimeout(timeout))

    return () => {
      active = false
      request.abort()
      window.clearTimeout(timeout)
      window.clearTimeout(expiry)
    }
  }, [refreshKey])

  return (
    <div className="printer-status-group" role="status" aria-label="Estado de impresion">
      <span className={`printer-status printer-status--${agent}`}>
        <strong>Agente</strong>
        <span>{agentLabels[agent]}</span>
      </span>
      <span className={`printer-status printer-status--${printer}`}>
        <strong>Impresora</strong>
        <span>{printerLabels[printer]}</span>
      </span>
    </div>
  )
}
