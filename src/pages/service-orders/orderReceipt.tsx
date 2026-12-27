import { createRoot, type Root } from 'react-dom/client'
import ActionIcon from '../../components/ActionIcon.tsx'
import Swal, { receiptToast } from '../../ui/alerts.ts'
import { serviceOrdersApi } from '../../api/serviceOrdersApi.ts'
import type { PrinterProfile, PrintJob, PrintJobStatus } from '../../types/serviceOrders.ts'

export function showOrderProgress(title: string) {
  void Swal.fire({
    titleText: title,
    showConfirmButton: false,
    allowEscapeKey: false,
    allowOutsideClick: false,
    returnFocus: false,
    didOpen: popup => {
      if (Swal.getPopup() === popup) Swal.showLoading()
    },
  })
}

function printIcon(host: HTMLElement) {
  const root = createRoot(host)
  root.render(<ActionIcon name="print" />)
  return root
}

export async function confirmCreatedOrder(number: string, customer: string, canPrint: boolean) {
  let icon: Root | undefined
  const result = await Swal.fire({
    customClass: { popup: 'order-created-popup' },
    icon: 'success',
    iconHtml: '<svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
    title: '¡Orden creada correctamente!',
    html: `
      <p>La orden ha sido registrada en el sistema.</p>
      <div class="receipt-panel">
        Número de orden
        <strong class="receipt-number"></strong>
        <div>Cliente <strong class="receipt-customer"></strong></div>
        <div>Estado <span class="receipt-badge">Registrada</span></div>
      </div>`,
    confirmButtonText: 'Aceptar',
    showDenyButton: canPrint,
    denyButtonText: '<span class="receipt-icon"></span> Imprimir comprobante',
    willOpen: popup => {
      popup.querySelector('.receipt-number')!.textContent = number
      popup.querySelector('.receipt-customer')!.textContent = customer
      const host = popup.querySelector<HTMLElement>('.receipt-icon')
      if (canPrint && host) icon = printIcon(host)
    },
    didDestroy: () => icon?.unmount(),
  })
  return result.isDenied
}

function formatOption(label: string, outline: string) {
  return `${label}<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
    <path d="${outline}"/><path d="M9 9h6m-6 4h4"/>
  </svg>`
}

export async function selectPrintProfile(number: string, customer: string, onOpen: () => void) {
  const icons: Root[] = []
  const result = await Swal.fire({
    title: '<span class="receipt-icon"></span> Imprimir comprobante',
    html: `<dl class="print-dialog-order">
      <dt>N.º de orden</dt><dd class="receipt-number"></dd>
      <dt>Cliente</dt><dd class="receipt-customer"></dd>
    </dl>
    <div id="print-format-label">Formato de impresión</div>`,
    willOpen: popup => {
      popup.querySelector('.receipt-number')!.textContent = number
      popup.querySelector('.receipt-customer')!.textContent = customer
      popup.querySelectorAll<HTMLElement>('.receipt-icon').forEach(host => icons.push(printIcon(host)))
      const formats = popup.querySelector('.swal2-radio')
      formats?.setAttribute('role', 'radiogroup')
      formats?.setAttribute('aria-labelledby', 'print-format-label')
    },
    didOpen: onOpen,
    didDestroy: () => icons.forEach(icon => icon.unmount()),
    customClass: { popup: 'print-options-popup', input: 'print-options-list' },
    input: 'radio',
    inputOptions: {
      thermal_escpos: formatOption('Ticket térmico · 80 mm', 'M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-3.5-2-3.5 2-3.5-2z'),
      system_pdf: formatOption('Resumen · Carta', 'M6 3h9l4 4v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 1-2zM15 3v4h4'),
    },
    inputValue: 'thermal_escpos',
    inputValidator: value => value ? undefined : 'Selecciona una opción para continuar.',
    showCancelButton: true,
    reverseButtons: true,
    confirmButtonText: '<span class="receipt-icon"></span> Imprimir',
    cancelButtonText: 'Cancelar',
  })
  const value: unknown = result.value
  return result.isConfirmed && (value === 'thermal_escpos' || value === 'system_pdf') ? value : undefined
}

const terminalPrintStatuses = new Set<PrintJobStatus>([
  'sent_to_printer',
  'sent_to_printer_with_warning',
  'failed',
  'unknown',
])

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds))

async function waitForPrintJob(
  jobId: string,
): Promise<{ job: PrintJob; timedOut: boolean }> {
  const deadline = Date.now() + 30000
  let latestJob: PrintJob | undefined
  while (Date.now() < deadline) {
    latestJob = await serviceOrdersApi.getPrintJob(jobId)
    if (terminalPrintStatuses.has(latestJob.status)) {
      return { job: latestJob, timedOut: false }
    }
    await wait(750)
  }
  return {
    job: latestJob ?? (await serviceOrdersApi.getPrintJob(jobId)),
    timedOut: true,
  }
}

export async function executePrint(orderId: string, printerProfile: PrinterProfile) {
  let jobId: string | undefined
  while (true) {
    showOrderProgress(jobId ? 'Consultando estado de impresión...' : 'Enviando comprobante a impresión...')
    try {
      // Si falla la consulta de estado, conservar el trabajo para no duplicar la impresión.
      jobId ??= (await serviceOrdersApi.print(orderId, printerProfile)).jobId
      const { job, timedOut } = await waitForPrintJob(jobId)
      if (timedOut || job.status === 'unknown') {
        await Swal.fire({
          icon: 'warning',
          title: timedOut ? 'Impresión en proceso' : 'Resultado de impresión incierto',
          text: 'La orden ya está registrada. Revisa la cola de impresión y el comprobante antes de reenviarlo desde el listado.',
        })
        return
      }
      if (job.status === 'failed') {
        jobId = undefined
        throw new Error(job.errorMessage || 'La impresora no pudo completar el trabajo.')
      }
      void receiptToast.fire({
        icon: job.status === 'sent_to_printer_with_warning' ? 'warning' : 'success',
        title: 'Comprobante enviado a impresión',
        text: job.warnings?.join(' ') || (job.status === 'sent_to_printer_with_warning' ? 'Revisa la cola de impresión.' : undefined),
      })
      return
    } catch (error) {
      const result = await Swal.fire({
        icon: 'error',
        title: jobId ? 'No se pudo confirmar el envío' : 'No fue posible imprimir el comprobante',
        text: ['La orden fue creada correctamente.', error instanceof Error ? error.message : '',
          'Revisa la cola antes de reintentar para evitar copias duplicadas.'].join(' '),
        showCancelButton: true,
        focusCancel: true,
        confirmButtonText: jobId ? 'Consultar estado' : 'Reintentar impresión',
        cancelButtonText: 'Cerrar',
      })
      if (!result.isConfirmed) return
    }
  }
}
