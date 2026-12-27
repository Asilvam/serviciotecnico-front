import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import ActionIcon from '../../components/ActionIcon.tsx'

type OrderMoreActionsProps = {
  orderNumber?: string
  onCancel?: () => void
  onDelete?: () => void
}

export default function OrderMoreActions({ orderNumber, onCancel, onDelete }: OrderMoreActionsProps) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const popover = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  const close = (restoreFocus: boolean) => {
    popover.current?.hidePopover()
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (!open) return

    const dismiss = () => {
      const panel = popover.current
      if (!panel?.matches(':popover-open')) return
      const restoreFocus = panel.contains(document.activeElement)
      panel.hidePopover()
      if (restoreFocus) trigger.current?.focus({ preventScroll: true })
    }
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', dismiss, true)
    return () => {
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', dismiss, true)
    }
  }, [open])

  const positionPopover = (event: MouseEvent<HTMLButtonElement>) => {
    const panel = popover.current
    if (!panel || panel.matches(':popover-open')) return

    const bounds = event.currentTarget.getBoundingClientRect()
    const gap = 6
    const opensAbove = window.innerHeight - bounds.bottom < 112 && bounds.top > 112

    panel.style.right = `${Math.max(8, document.documentElement.clientWidth - bounds.right)}px`
    panel.style.top = opensAbove ? 'auto' : `${bounds.bottom + gap}px`
    panel.style.bottom = opensAbove ? `${window.innerHeight - bounds.top + gap}px` : 'auto'
  }

  if (!onCancel && !onDelete) return null

  return (
    <>
      <button
        ref={trigger}
        className="btn btn-ghost order-more-actions"
        type="button"
        popoverTarget={id}
        aria-expanded={open}
        title="Mas acciones"
        aria-label={orderNumber ? `Mas acciones de ${orderNumber}` : 'Mas acciones'}
        onClick={positionPopover}
      >
        <ActionIcon name="more" />
      </button>
      <div
        ref={popover}
        id={id}
        popover="auto"
        className="order-actions-popover"
        role="group"
        aria-label="Acciones adicionales de la orden"
        onToggle={event => {
          const panel = event.currentTarget
          const isOpen = panel.matches(':popover-open')
          setOpen(isOpen)
          if (isOpen) panel.querySelector('button')?.focus({ preventScroll: true })
        }}
        onBlur={event => {
          const next = event.relatedTarget
          if (next && next !== trigger.current && !event.currentTarget.contains(next) &&
            event.currentTarget.matches(':popover-open')) {
            close(false)
          }
        }}
        onKeyDown={event => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          close(true)
        }}
      >
        {onCancel && (
          <button type="button" onClick={() => { close(true); onCancel() }}>
            <ActionIcon name="disable" />
            Cancelar orden
          </button>
        )}
        {onDelete && (
          <button type="button" className="order-action-destructive" onClick={() => { close(true); onDelete() }}>
            <ActionIcon name="delete" />
            Eliminar definitivamente
          </button>
        )}
      </div>
    </>
  )
}
