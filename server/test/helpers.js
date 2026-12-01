import { randomUUID } from 'node:crypto'
import { pool, openConnection, databaseParams } from '../src/config/db.js'
import { runMigrations } from '../src/db/migrator.js'
import { hashPassword } from '../src/utils/crypto.js'

// Garde-fou : les tests vident les tables, ils ne doivent JAMAIS toucher la vraie base
const dbName = databaseParams().database
if (!dbName.endsWith('_test') || process.env.NODE_ENV === 'production') {
  throw new Error(`Refus d'exécuter les tests sur « ${dbName} » : la base de test doit se terminer par _test`)
}

export const ORIGIN = 'http://localhost:5173'
export const ADMIN = { email: 'admin@test.local', password: 'Admin-Test-2026!', name: 'Admin Test' }
export const USER = { email: 'user@test.local', password: 'User-Test-2026!', name: 'User Test' }

/** Base vierge : migrations à jour, tables vidées, paramètres par défaut, 1 admin + 1 utilisateur */
export async function resetDatabase() {
  await runMigrations({ log: () => {} })
  // MySQL ne sait pas vider des tables liées d'un coup : on suspend les clés étrangères
  // sur UNE connexion dédiée (le réglage ne concerne que cette session)
  const conn = await openConnection()
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0')
    for (const t of ['quote_items', 'quotes', 'interactions', 'documents', 'contact_tags', 'tags', 'push_subscriptions', 'app_keys', 'contacts', 'activity_log', 'alerts_sent', 'catalog_items', 'message_templates', 'password_tokens', 'sessions', 'users', 'settings']) {
      await conn.query(`TRUNCATE TABLE \`${t}\``)
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1')
    await conn.query("INSERT INTO settings (id, default_terms) VALUES (1, 'Conditions de test')")
    for (const [u, role] of [[ADMIN, 'admin'], [USER, 'user']]) {
      await conn.query('INSERT INTO users (id, email, name, role, password_hash) VALUES (?, ?, ?, ?, ?)', [randomUUID(), u.email, u.name, role, await hashPassword(u.password)])
    }
  } finally {
    await conn.end()
  }
}

/** Démarre l'application sur un port libre */
export async function startServer() {
  const { default: app } = await import('../src/app.js')
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })
  const base = `http://127.0.0.1:${server.address().port}/api`
  return { base, close: () => new Promise((r) => server.close(r)) }
}

/**
 * Petit client HTTP avec gestion du cookie de session (comme un navigateur).
 * Envoie l'en-tête Origin de l'interface sur les requêtes qui modifient des données.
 */
export function client(base) {
  let cookie = ''
  async function request(method, path, body, headers = {}) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(method !== 'GET' ? { Origin: ORIGIN } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    const setCookie = res.headers.get('set-cookie')
    if (setCookie) {
      const [pair] = setCookie.split(';')
      cookie = pair.endsWith('=') ? '' : pair
    }
    const type = res.headers.get('content-type') ?? ''
    const data = type.includes('json') ? await res.json() : type.includes('pdf') ? await res.arrayBuffer() : await res.text()
    return { status: res.status, data, headers: res.headers, setCookie }
  }
  return {
    get: (p, h) => request('GET', p, undefined, h),
    post: (p, b, h) => request('POST', p, b ?? {}, h),
    put: (p, b, h) => request('PUT', p, b, h),
    patch: (p, b, h) => request('PATCH', p, b, h),
    delete: (p, h) => request('DELETE', p, undefined, h),
    login: (u) => request('POST', '/auth/login', { email: u.email, password: u.password }),
    get cookie() {
      return cookie
    },
  }
}

export { pool }
