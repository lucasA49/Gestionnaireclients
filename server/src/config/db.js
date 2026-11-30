import pg from 'pg'

// NUMERIC -> nombre JS (montants) ; DATE -> chaîne 'YYYY-MM-DD' (évite les décalages de fuseau)
pg.types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)))
pg.types.setTypeParser(1082, (v) => v)
pg.types.setTypeParser(20, (v) => parseInt(v, 10)) // COUNT(*)

// Pool de connexions unique, partagé par tous les modèles
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })

export const query = (text, params) => pool.query(text, params)

// Exécute fn(client) dans une transaction (BEGIN / COMMIT / ROLLBACK)
export async function transaction(fn) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
