import { it, expect } from 'vitest'
import { hoursWord, sunWord } from '../measures'

it.each([[0, '0 h'], [7, '7 h'], [7.5, '7.5 h']])('%d hours of sleep reads "%s"', (h, text) => { expect(hoursWord(h)).toBe(text) })
it.each([[0, '0 min'], [59, '59 min'], [60, '1 h'], [75, '1 h 15 min'], [720, '12 h']])('%d minutes outside reads "%s"', (min, text) => { expect(sunWord(min)).toBe(text) })
