export const ITEMS_PER_PAGE = 25

export function paginate<T>(items: T[], requestedPage: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE))
  const page = Math.min(Math.max(1, requestedPage), totalPages)
  const offset = (page - 1) * ITEMS_PER_PAGE
  return { page, totalPages, items: items.slice(offset, offset + ITEMS_PER_PAGE),
    first: items.length ? offset + 1 : 0, last: Math.min(offset + ITEMS_PER_PAGE, items.length) }
}
