import { handleDialogKey } from '../../ui/dialogFocus.ts'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'

type OrderDialogProps = {
  title: string
  description: string
  onClose: () => void
  returnFocus: HTMLElement | null
  inactive?: boolean
  nested?: boolean
  saving?: boolean
  children: ReactNode
}

export default function OrderDialog({
  title,
  description,
  onClose,
  returnFocus,
  inactive,
  nested,
  saving,
  children,
}: OrderDialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const panel = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const dialog = panel.current
    if (!dialog) return

    const initialFocus = dialog.querySelector<HTMLElement>('[data-order-initial-focus]')
    initialFocus?.focus({ preventScroll: true })

    return () => {
      // Wait for React to remove the dialog and reactivate the underlying controls.
      requestAnimationFrame(() => {
        if (!dialog.isConnected && returnFocus?.isConnected &&
          !document.activeElement?.closest('.swal2-popup[aria-modal="true"]')) {
          returnFocus.focus({ preventScroll: true })
        }
      })
    }
  }, [returnFocus])

  return (
    <div
      className={`modal-overlay order-dialog-overlay${nested ? ' modal-overlay-nested' : ''}`}
      inert={inactive}
      onMouseDown={event => {
        if (event.target === event.currentTarget) event.preventDefault()
      }}
      onClick={event => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <div
        ref={panel}
        className={nested ? 'modal' : 'modal modal-lg'}
        role="dialog"
        aria-modal={!inactive}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={event => handleDialogKey(event, onClose, saving)}
      >
        <div className="modal-header">
          <div>
            <h2 id={titleId} tabIndex={-1} data-order-initial-focus={nested ? undefined : ''}>{title}</h2>
            <p id={descriptionId}>{description}</p>
          </div>
          <button className="btn btn-ghost order-close" type="button" aria-label="Cerrar" onClick={onClose} disabled={saving}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
