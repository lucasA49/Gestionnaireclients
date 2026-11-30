import { test } from 'node:test'
import assert from 'node:assert/strict'
import { errorHandler } from '../../src/middlewares/errorHandler.js'

function handle(err) {
  let status
  let body
  const res = { status: (s) => ((status = s), res), json: (b) => ((body = b), res) }
  const original = console.error
  console.error = () => {}
  try {
    errorHandler(err, {}, res, () => {})
  } finally {
    console.error = original
  }
  return { status, body }
}

test('erreurs MySQL / MariaDB traduites par numéro', () => {
  assert.equal(handle({ sqlState: '23000', errno: 1451 }).status, 409) // contact utilisé par un devis
  assert.equal(handle({ sqlState: '23000', errno: 1452 }).status, 400) // contact lié inexistant
  assert.equal(handle({ sqlState: '23000', errno: 1062 }).status, 409) // doublon
  assert.equal(handle({ sqlState: '22001', errno: 1406 }).status, 400) // texte trop long
  assert.equal(handle({ sqlState: 'HY000', errno: 3819 }).status, 400) // CHECK MySQL
  assert.equal(handle({ sqlState: '23000', errno: 4025 }).status, 400) // CHECK MariaDB
})

test('erreur inconnue : 500 sans aucun détail technique', () => {
  const { status, body } = handle(Object.assign(new Error("Table 'secret' doesn't exist"), { sqlState: '42S02', errno: 1146 }))
  assert.equal(status, 500)
  assert.deepEqual(body, { message: 'Erreur serveur' })
})
