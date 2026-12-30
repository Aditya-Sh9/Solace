/** A stand-in for sessionStorage; with `isBlocked`, every call throws the way a locked-down browser does. */
export function memoryStorage(isBlocked = false) {
  const items = new Map<string, string>()
  const open = () => { if (isBlocked) throw new Error('storage is blocked') }
  return {
    items,
    getItem:    (k: string) => { open(); return items.get(k) ?? null },
    setItem:    (k: string, v: string) => { open(); items.set(k, v) },
    removeItem: (k: string) => { open(); items.delete(k) },
  }
}
