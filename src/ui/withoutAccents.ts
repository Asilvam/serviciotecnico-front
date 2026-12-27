export function withoutAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC')
}
