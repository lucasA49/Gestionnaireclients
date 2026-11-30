import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import path from 'node:path'
import { destructiveStatements, assertSafeMigration, loadMigrations } from '../../src/db/migrator.js'

const m = (sql, version = '004') => ({ version, file: `${version}_test.sql`, sql })

test('les migrations du projet n’effacent aucune donnée', async () => {
  for (const migration of await loadMigrations()) assert.deepEqual(destructiveStatements(migration.sql), [], migration.file)
})

test('instructions destructrices détectées', () => {
  for (const sql of [
    'DROP TABLE contacts;',
    'drop   database gestion;',
    'ALTER TABLE contacts DROP COLUMN notes;',
    'ALTER TABLE contacts DROP notes;',
    'TRUNCATE TABLE quotes;',
    'TRUNCATE quotes',
    'DELETE FROM contacts;',
    'DELETE FROM `quotes`',
  ]) {
    assert.ok(destructiveStatements(sql).length, sql)
  }
})

test('instructions sans perte de données autorisées', () => {
  for (const sql of [
    'CREATE TABLE IF NOT EXISTS x (id INT);',
    'ALTER TABLE contacts ADD COLUMN tags VARCHAR(100) NULL;',
    'ALTER TABLE contacts DROP INDEX idx_contacts_kind;',
    'ALTER TABLE quotes DROP FOREIGN KEY fk_quotes_contact;',
    "DELETE FROM sessions WHERE expires_at < NOW(3);",
    '-- DROP TABLE contacts (commentaire)\nSELECT 1;',
    '/* TRUNCATE quotes */ SELECT 1;',
  ]) {
    assert.deepEqual(destructiveStatements(sql), [], sql)
  }
})

test('migration destructrice bloquée, sauf autorisation explicite ET marquée dans le fichier', () => {
  assert.throws(() => assertSafeMigration(m('DROP TABLE contacts;'), {}), /bloquée/)
  assert.throws(() => assertSafeMigration(m('-- @destructive\nDROP TABLE contacts;'), {}), /bloquée/) // pas de variable
  assert.throws(() => assertSafeMigration(m('DROP TABLE contacts;'), { ALLOW_DESTRUCTIVE_MIGRATION: '004' }), /bloquée/) // pas de marqueur
  assert.throws(() => assertSafeMigration(m('-- @destructive\nDROP TABLE contacts;'), { ALLOW_DESTRUCTIVE_MIGRATION: '005' }), /bloquée/) // mauvais numéro
  assert.doesNotThrow(() => assertSafeMigration(m('-- @destructive\nDROP TABLE contacts;'), { ALLOW_DESTRUCTIVE_MIGRATION: '004' }))
})

test('en production, les sauvegardes sont rangées hors du dossier de l’application', () => {
  const dir = (env) =>
    execFileSync(process.execPath, ['--input-type=module', '-e', "import('./src/services/backupService.js').then(m => process.stdout.write(m.BACKUP_DIR))"], {
      env: { PATH: process.env.PATH, ...env },
    }).toString()
  assert.equal(dir({ NODE_ENV: 'production' }), path.join(homedir(), 'gestion-clients-backups'))
  assert.equal(dir({ NODE_ENV: 'development' }), path.resolve('backups'))
  assert.equal(dir({ NODE_ENV: 'production', BACKUP_DIR: '/tmp/x' }), '/tmp/x')
})
