import { describe, it, expect } from 'vitest'
import { isPasswordValid, passwordScore } from '../features/auth/password.js'
import { passwordPolicyError } from '../../../server/src/utils/crypto.js'

const samples = ['', 'court', 'toutenminuscules', 'Bonjour-2026', 'bonjour2026!', 'MAJUSCULES123', 'Abcdefghij', 'x'.repeat(129) + 'A1!', 'Très-Long-Mot-De-Passe-2026!']

describe('politique de mot de passe', () => {
  it.each(samples)('même verdict que le serveur : %s', (p) => {
    expect(isPasswordValid(p)).toBe(passwordPolicyError(p) === null)
  })

  it('jauge de robustesse', () => {
    expect(passwordScore('')).toBe(0)
    expect(passwordScore('abc')).toBeLessThanOrEqual(1)
    expect(passwordScore('Bonjour-2026')).toBeGreaterThanOrEqual(3)
    expect(passwordScore('Très-Long-Mot-De-Passe-2026!')).toBe(4)
  })
})
