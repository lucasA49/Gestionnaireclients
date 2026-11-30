import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeBody, cleanQuery } from '../../src/middlewares/security.js'

const run = (mw, req) => new Promise((resolve) => mw(req, {}, () => resolve(req)))

test('XSS : balises, scripts et protocoles dangereux supprimés', async () => {
  const req = await run(sanitizeBody, {
    body: {
      first_name: '<script>alert(1)</script>Jean',
      last_name: '<img src=x onerror=alert(1)>Dupont',
      website: 'javascript:alert(1)',
      notes: 'budget < 5k et > 2k',
      items: [{ description: '<b>Site</b> vitrine<iframe src="//evil"></iframe>' }],
    },
  })
  assert.equal(req.body.first_name, 'Jean')
  assert.equal(req.body.last_name, 'Dupont')
  assert.equal(req.body.website, '')
  assert.equal(req.body.notes, 'budget < 5k et > 2k') // texte légitime conservé
  assert.equal(req.body.items[0].description, 'Site vitrine')
})

test('XSS : les mots de passe ne sont jamais modifiés', async () => {
  const req = await run(sanitizeBody, { body: { password: '<Mot>de-passe!', new_password: '<b>x</b>' } })
  assert.equal(req.body.password, '<Mot>de-passe!')
  assert.equal(req.body.new_password, '<b>x</b>')
})

test('pollution de prototype : clés __proto__ / constructor ignorées', async () => {
  const req = await run(sanitizeBody, { body: JSON.parse('{"a":1,"__proto__":{"isAdmin":true},"constructor":{"x":1}}') })
  assert.deepEqual(Object.keys(req.body), ['a'])
  assert.equal({}.isAdmin, undefined)
})

test('HPP : une seule valeur par paramètre, objets refusés', async () => {
  const req = await run(cleanQuery, { query: { kind: ['client', 'prospect'], search: 'abc', nested: { a: 'b' } } })
  assert.deepEqual(req.query, { kind: 'prospect', search: 'abc' })
})
