import Swal, { type SweetAlertOptions } from 'sweetalert2'

const defaults = {
  confirmButtonText: 'Aceptar',
  cancelButtonText: 'Cancelar',
  closeButtonAriaLabel: 'Cerrar',
  confirmButtonColor: 'var(--accent)',
  cancelButtonColor: 'var(--slate-700)',
  heightAuto: false,
  returnFocus: true,
} satisfies SweetAlertOptions

export default Swal.mixin(defaults)

const toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
})

export const receiptToast = toast.mixin({ timer: 3500 })

export function showOrderSuccess(title: string, number: string | undefined, message: string) {
  void toast.fire({
    icon: 'success',
    iconHtml: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg>',
    titleText: title,
    text: [number, message].filter(Boolean).join(' · '),
    timer: 3000,
    customClass: { popup: 'order-success-toast' },
  })
}
