import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import type { ServiceOrderStatus } from '../../types/serviceOrders.ts'
import { orderStatusLabels as statusLabels } from '../../utils/orderStatusOptions.ts'

type Props = {
  status: ServiceOrderStatus
  orderNumber?: string
  choices: ServiceOrderStatus[]
  locked: boolean
  saving: boolean
  onChange: (status: ServiceOrderStatus) => Promise<void>
}

export default function OrderStatusPicker({ status, orderNumber, choices, locked, saving, onChange }: Props) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [failure, setFailure] = useState<{ from: ServiceOrderStatus; destination: ServiceOrderStatus; message: string } | null>(null)

  useEffect(() => {
    if (!open) return
    const dismiss = (event: Event) => {
      const menu = panel.current
      if (!menu?.matches(':popover-open')) return
      if (event.target instanceof Node && menu.contains(event.target)) return
      const restoreFocus = menu.contains(document.activeElement)
      menu.hidePopover()
      if (restoreFocus) trigger.current?.focus({ preventScroll: true })
    }
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', dismiss, true)
    return () => {
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', dismiss, true)
    }
  }, [open])

  const position = (event: MouseEvent<HTMLButtonElement>) => {
    if (locked) {
      event.preventDefault()
      return
    }
    const menu = panel.current
    if (!menu || menu.matches(':popover-open')) return

    const bounds = event.currentTarget.getBoundingClientRect()
    const viewportWidth = document.documentElement.clientWidth
    const viewportHeight = document.documentElement.clientHeight
    const gap = 6
    const margin = 8
    const below = viewportHeight - bounds.bottom - gap - margin
    const above = bounds.top - gap - margin
    const opensAbove = below < (choices.length + 1) * 44 + 12 && above > below

    menu.style.left = `${Math.max(margin, Math.min(bounds.left, viewportWidth - 226 - margin))}px`
    menu.style.top = opensAbove ? 'auto' : `${bounds.bottom + gap}px`
    menu.style.bottom = opensAbove ? `${viewportHeight - bounds.top + gap}px` : 'auto'
    menu.style.maxHeight = `${opensAbove ? above : below}px`
  }

  const choose = async (destination: ServiceOrderStatus) => {
    if (locked || !choices.includes(destination)) return
    panel.current?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
    setFailure(null)
    try {
      await onChange(destination)
    } catch (error) {
      setFailure({
        from: status,
        destination,
        message: error instanceof Error ? error.message : 'No se pudo actualizar el estado.',
      })
    }
  }

  const stateClass = `order-state order-state--${status}`
  const label = statusLabels[status]
  const statusText = <><span className="order-state-dot" aria-hidden="true" />{label}</>

  if (!choices.length) return <span className={stateClass}>{statusText}</span>

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`${stateClass} order-state-editable`}
        popoverTarget={id}
        aria-disabled={locked}
        aria-expanded={open}
        aria-label={`Cambiar estado de ${orderNumber || 'la orden'}. Estado actual: ${label}`}
        onClick={position}
      >
        {statusText}<span aria-hidden="true">▾</span>
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        className="order-actions-popover order-status-popover"
        role="group"
        aria-label="Nuevo estado"
        onToggle={event => {
          const menu = event.currentTarget
          const isOpen = menu.matches(':popover-open')
          setOpen(isOpen)
          if (isOpen) menu.querySelector('button')?.focus({ preventScroll: true })
        }}
        onBlur={event => {
          const next = event.relatedTarget
          if (next && next !== trigger.current && !event.currentTarget.contains(next)) {
            event.currentTarget.hidePopover()
          }
        }}
        onKeyDown={event => {
          if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault()
            const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
            const index = buttons.findIndex(button => button === document.activeElement)
            const step = event.key === 'ArrowDown' ? 1 : -1
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
              : (index + step + buttons.length) % buttons.length
            buttons[next]?.focus()
            return
          }
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          event.currentTarget.hidePopover()
          trigger.current?.focus({ preventScroll: true })
        }}
      >
        <div className={`order-current order-state--${status}`}>
          {statusText}<span aria-label="Estado actual">✓</span>
        </div>
        {choices.map(destination => (
          <button key={destination} type="button" onClick={() => { void choose(destination) }}>
            <span className={`order-status-option order-state--${destination}`} aria-hidden="true" />
            {statusLabels[destination]}
          </button>
        ))}
      </div>
      <span className="order-status-progress" role="status">{saving ? 'Guardando…' : ''}</span>
      {failure?.from === status && (
        <div className="order-status-error">
          <span role="alert">{failure.message}</span>
          {choices.includes(failure.destination) && (
            <button type="button" disabled={locked} onClick={() => { void choose(failure.destination) }}>Reintentar</button>
          )}
        </div>
      )}
    </>
  )
}
