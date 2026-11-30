// Exécute db/schema.sql sur la base définie dans DATABASE_URL : npm run db:init
import { readFile } from 'node:fs/promises'
import { pool } from '../src/config/db.js'

const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
await pool.query(sql)
console.log('Schéma appliqué ✔')
await pool.end()
