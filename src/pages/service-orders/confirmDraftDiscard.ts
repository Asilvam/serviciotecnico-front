import Swal from '../../ui/alerts.ts'

export async function confirmDraftDiscard(): Promise<boolean> {
  const previousFocus = document.activeElement
  let confirmed = false

  const result = await Swal.fire({
    icon: 'warning',
    title: '¿Descartar cambios?',
    text: 'Los cambios de este formulario se perderan.',
    showCancelButton: true,
    confirmButtonText: 'Descartar cambios',
    cancelButtonText: 'Seguir editando',
    focusCancel: true,
    returnFocus: false,
    preConfirm: () => { confirmed = true },
    didClose: () => {
      if (!confirmed && previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true })
      }
    },
    confirmButtonColor: 'var(--text-error)',
  })
  return result.isConfirmed
}
