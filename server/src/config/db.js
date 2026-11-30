import mysql from 'mysql2/promise'

// ---------------------------------------------------------------
//  Connexion MySQL / MariaDB (Hostinger utilise MariaDB)
//  DATABASE_URL=mysql://utilisateur:motdepasse@hote:3306/base
// ---------------------------------------------------------------

/**
 * Réglages imposés à CHAQUE connexion, pour un comportement identique
 * en local (MySQL) et chez Hostinger (MariaDB), quelle que soit leur configuration :
 *  - fuseau UTC : NOW() et les DATETIME sont toujours en UTC
 *  - mode strict : une donnée invalide provoque une erreur au lieu d'être tronquée en silence
 */
const SESSION_SQL = [
  "SET time_zone = '+00:00'",
  "SET SESSION sql_mode = 'STRICT_ALL_TABLES,ONLY_FULL_GROUP_BY,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'",
]

/**
 * Paramètres de connexion, au choix :
 *  - DATABASE_URL=mysql://utilisateur:motdepasse@hote:3306/base
 *    (les caractères spéciaux du mot de passe doivent alors être encodés : @ -> %40, # -> %23…)
 *  - ou DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME séparément : le mot de passe se colle
 *    tel quel (recommandé chez Hostinger, dont les mots de passe générés contiennent des symboles)
 */
export function databaseParams(env = process.env) {
  if (env.DATABASE_URL && env.DB_HOST) {
    throw new Error('DATABASE_URL et DB_HOST sont tous deux définis : gardez une seule des deux méthodes (supprimez l’autre)')
  }
  if (env.DATABASE_URL) {
    let url
    try {
      url = new URL(env.DATABASE_URL)
    } catch {
      throw new Error('DATABASE_URL invalide (si le mot de passe contient @ # ? / :, utilisez plutôt DB_HOST, DB_USER, DB_PASSWORD, DB_NAME)')
    }
    if (!['mysql:', 'mariadb:'].includes(url.protocol)) {
      throw new Error('DATABASE_URL doit commencer par mysql:// (ex. mysql://user:motdepasse@localhost:3306/base)')
    }
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.slice(1)),
    }
  }
  const missing = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'].filter((k) => !env[k])
  if (missing.length === 4) throw new Error('Base de données non configurée : renseignez DATABASE_URL ou DB_HOST, DB_USER, DB_PASSWORD, DB_NAME')
  if (missing.length) throw new Error(`Configuration de la base incomplète : ${missing.join(', ')} manquant(s)`)
  return { host: env.DB_HOST, port: Number(env.DB_PORT || 3306), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME }
}

// Base sur la même machine : aucun réseau traversé
const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

export function connectionOptions(extra = {}) {
  const params = databaseParams()
  return {
    ...params,
    // MySQL ≥ 8 (méthode caching_sha2_password) : sans TLS, la 1re connexion d'un utilisateur exige de
    // récupérer la clé publique du serveur. Autorisé UNIQUEMENT en local (rien à intercepter) ;
    // pour une base distante, utilisez DATABASE_SSL=true.
    allowPublicKeyRetrieval: LOOPBACK.has(params.host),
    charset: 'utf8mb4_unicode_ci',
    timezone: 'Z', // les objets Date JS sont envoyés et relus en UTC
    dateStrings: ['DATE'], // DATE -> 'AAAA-MM-JJ' (pas de décalage de fuseau)
    decimalNumbers: true, // DECIMAL -> nombre JS (montants)
    supportBigNumbers: true, // COUNT(*)… -> nombre JS
    // TINYINT(1) -> booléen JS (true / false)
    typeCast(field, next) {
      if (field.type === 'TINY' && field.length === 1) {
        const v = field.string()
        return v === null ? null : v === '1'
      }
      return next()
    },
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
    connectTimeout: 10_000,
    enableKeepAlive: true,
    multipleStatements: false, // jamais plusieurs requêtes d'un coup (limite l'impact d'une injection)
    ...extra,
  }
}

// Pool créé à la première utilisation (et non au chargement du fichier) : une configuration
// manquante est ainsi signalée proprement par la vérification de démarrage (config/env.js).
let realPool = null
function getPool() {
  if (!realPool) {
    realPool = mysql.createPool({ ...connectionOptions(), connectionLimit: 10, waitForConnections: true, queueLimit: 0 })
    // Réglages de session dès qu'une connexion est ouverte (exécutés avant toute requête de cette connexion).
    // `conn` est ici la connexion « callback » sous-jacente de mysql2 (pas la version promesse).
    realPool.on('connection', (conn) => {
      for (const sql of SESSION_SQL) {
        conn.query(sql, (err) => err && console.error('[db] réglage de session impossible :', err.message))
      }
    })
  }
  return realPool
}

export const pool = {
  query: (...args) => getPool().query(...args),
  getConnection: () => getPool().getConnection(),
  async end() {
    if (!realPool) return
    const p = realPool
    realPool = null
    await p.end()
  },
}

/** Connexion isolée (migrations, sauvegardes) avec les mêmes réglages */
export async function openConnection(extra = {}) {
  const conn = await mysql.createConnection(connectionOptions(extra))
  for (const sql of SESSION_SQL) await conn.query(sql)
  return conn
}

/**
 * Interface commune pool / transaction :
 *   query(sql, params)    -> lignes (SELECT) ou { affectedRows, insertId } (écriture)
 *   queryOne(sql, params) -> première ligne ou null
 * Les paramètres sont toujours passés à part ("?"), jamais concaténés : protection contre l'injection SQL.
 * `sql` peut aussi être un objet { text, values } (voir utils/sql.js).
 */
function wrap(executor) {
  const query = async (sql, params = []) => {
    const [text, values] = typeof sql === 'object' ? [sql.text, sql.values] : [sql, params]
    const [result] = await executor.query(text, values)
    return result
  }
  return {
    query,
    queryOne: async (sql, params) => (await query(sql, params))[0] ?? null,
  }
}

export const { query, queryOne } = wrap(pool)

/** Exécute fn(db) dans une transaction (COMMIT si tout réussit, ROLLBACK sinon) */
export async function transaction(fn) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const result = await fn(wrap(conn))
    await conn.commit()
    return result
  } catch (err) {
    await conn.rollback().catch(() => {})
    throw err
  } finally {
    conn.release()
  }
}
