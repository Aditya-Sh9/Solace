// How a logged amount reads on the day card.

export function hoursWord(h: number): string {
  return `${Number.isInteger(h) ? h : h.toFixed(1)} h`
}

export function sunWord(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const rest = min % 60
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`
}
