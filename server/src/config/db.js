import pg from 'pg'

// Pool de connexions unique, partagé par tous les modèles
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
})

export const query = (text, params) => pool.query(text, params)
