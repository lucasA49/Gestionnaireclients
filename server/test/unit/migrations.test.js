import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { loadMigrations } from '../../src/db/migrator.js'

test('migrations du projet : numérotées, ordonnées, sans doublon', async () => {
  const migrations = await loadMigrations()
  assert.ok(migrations.length >= 1)
  assert.equal(migrations[0].version, '001')
  const versions = migrations.map((m) => Number(m.version))
  assert.deepEqual(versions, [...versions].sort((a, b) => a - b))
})

test('migrations : deux fichiers avec le même numéro => erreur', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'migr-'))
  try {
    await writeFile(path.join(dir, '001_a.sql'), 'SELECT 1;')
    await writeFile(path.join(dir, '001_b.sql'), 'SELECT 1;')
    await assert.rejects(loadMigrations(dir), /même numéro/)
  } finally {
    await rm(dir, { recursive: true })
  }
})

test('migrations : la somme de contrôle change si le fichier est modifié', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'migr-'))
  try {
    await writeFile(path.join(dir, '001_a.sql'), 'SELECT 1;')
    const [a] = await loadMigrations(dir)
    await writeFile(path.join(dir, '001_a.sql'), 'SELECT 2;')
    const [b] = await loadMigrations(dir)
    assert.notEqual(a.checksum, b.checksum)
  } finally {
    await rm(dir, { recursive: true })
  }
})
