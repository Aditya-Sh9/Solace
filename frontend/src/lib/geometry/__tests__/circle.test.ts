import { describe, it, expect } from 'vitest'
import { sinDeg, cosDeg, polar } from '../circle'

const rad = (d: number) => (d * Math.PI) / 180

describe('sinDeg and cosDeg', () => {
  it('agree with Math.sin and Math.cos over four turns, far below a pixel', () => {
    for (let d = -720; d <= 720; d += 0.5) {
      expect(Math.abs(sinDeg(d) - Math.sin(rad(d)))).toBeLessThan(1e-9)
      expect(Math.abs(cosDeg(d) - Math.cos(rad(d)))).toBeLessThan(1e-9)
    }
  })
  it('repeat exactly every turn', () => { for (const d of [0, 30, 135, 270]) expect(sinDeg(d + 360)).toBe(sinDeg(d)) })
})

it('polar reads like a clock: 12, 3, 6 and 9', () => {
  for (const [deg, x, y] of [[0, 100, 50], [90, 150, 100], [180, 100, 150], [270, 50, 100]]) {
    const [px, py] = polar(100, 100, 50, deg)
    expect(px).toBeCloseTo(x, 9)
    expect(py).toBeCloseTo(y, 9)
  }
})
