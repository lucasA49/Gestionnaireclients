import { describe, it, expect, vi, afterEach } from 'vitest'
import { daysFromToday, relativeDay, toDate, fullName, initials, fromLocalInput, toLocalInput } from '../lib/format.js'

afterEach(() => vi.useRealTimers())

describe('dates', () => {
  it('une date « AAAA-MM-JJ » est lue en heure locale (pas de décalage d’un jour)', () => {
    const d = toDate('2027-01-15')
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2027, 0, 15])
  })

  it('jours restants et libellés relatifs', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 30, 15, 0))
    expect(daysFromToday('2026-11-30')).toBe(0)
    expect(daysFromToday('2026-12-03')).toBe(3)
    expect(daysFromToday('2026-11-28')).toBe(-2)
    expect(relativeDay('2026-11-30')).toBe("Aujourd'hui")
    expect(relativeDay('2026-12-01')).toBe('Demain')
    expect(relativeDay('2026-11-28')).toBe('Il y a 2 jours')
  })

  it('aller-retour avec les champs datetime-local', () => {
    const iso = new Date(2026, 11, 3, 10, 30).toISOString()
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso)
    expect(fromLocalInput('')).toBeNull()
  })
})

describe('noms', () => {
  it('nom complet et initiales', () => {
    expect(fullName({ first_name: 'Élodie', last_name: 'Martin' })).toBe('Élodie Martin')
    expect(initials({ first_name: 'élodie', last_name: 'martin' })).toBe('ÉM')
    expect(initials(null)).toBe('')
  })
})
