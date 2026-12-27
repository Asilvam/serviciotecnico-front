import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'

export function handleDialogKey(event: KeyboardEvent<HTMLDivElement>, onClose: () => void, saving?: boolean) {
  if (event.defaultPrevented) return

  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    if (!saving) onClose()
    return
  }
  if (event.key !== 'Tab') return

  const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
    'button, input, select, textarea, a[href], [tabindex]',
  )).filter(element =>
    element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0,
  )
  const first = focusable[0]
  const last = focusable.at(-1)
  const active = document.activeElement

  if (!first || !last) {
    event.preventDefault()
  } else if (event.shiftKey && (active === first || !focusable.some(element => element === active))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}


export function useFormDialog(open: boolean, saving: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const opener = useRef<Element | null>(null)
  useLayoutEffect(() => {
    const panel = ref.current
    if (!open || !panel) return
    if (!panel.contains(document.activeElement)) opener.current = document.activeElement
    const trigger = opener.current
    panel.querySelector<HTMLElement>('form :is(input:not([type=hidden]), .search-select-trigger, select):enabled')
      ?.focus({ preventScroll: true })
    return () => {
      requestAnimationFrame(() => {
        if (!panel.isConnected && trigger instanceof HTMLElement && trigger.isConnected &&
          !document.querySelector('.swal2-popup[aria-modal=true]')) {
          trigger.focus({ preventScroll: true })
        }
      })
    }
  }, [open])

  return {
    ref,
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => handleDialogKey(event, onClose, saving),
    onClick: saving ? undefined : onClose,
  }
}
