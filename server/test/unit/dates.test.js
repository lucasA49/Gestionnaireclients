import { test } from 'node:test'
import assert from 'node:assert/strict'
import { today, currentYear, addDays, startOfDay } from '../../src/utils/dates.js'

// Fuseau Europe/Paris (APP_TIMEZONE dans .env.test)

test("« aujourd'hui » suit l'heure de Paris, pas l'heure UTC", () => {
  assert.equal(today(new Date('2026-11-30T23:30:00Z')), '2026-12-01') // 0 h 30 à Paris
  assert.equal(today(new Date('2026-11-30T22:59:00Z')), '2026-11-30') // 23 h 59 à Paris
  assert.equal(today(new Date('2026-07-14T22:30:00Z')), '2026-07-15') // été : UTC+2
})

test('année en cours au réveillon', () => {
  assert.equal(currentYear(new Date('2026-12-31T23:30:00Z')), 2027)
  assert.equal(currentYear(new Date('2026-12-31T22:30:00Z')), 2026)
})

test('ajout de jours : fins de mois, d’année, années bissextiles', () => {
  assert.equal(addDays('2026-01-31', 1), '2026-02-01')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(addDays('2026-11-30', 30), '2026-12-30')
})

test('minuit heure de Paris, y compris les jours de changement d’heure', () => {
  assert.equal(startOfDay('2026-11-30').toISOString(), '2026-11-29T23:00:00.000Z') // hiver
  assert.equal(startOfDay('2026-07-14').toISOString(), '2026-07-13T22:00:00.000Z') // été
  assert.equal(startOfDay('2026-03-29').toISOString(), '2026-03-28T23:00:00.000Z') // passage à l'heure d'été
  assert.equal(startOfDay('2026-10-25').toISOString(), '2026-10-24T22:00:00.000Z') // passage à l'heure d'hiver
  assert.equal(startOfDay('2026-03-30').toISOString(), '2026-03-29T22:00:00.000Z') // lendemain : déjà UTC+2
})
