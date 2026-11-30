import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import routes from './routes/index.js'
import { notFound, errorHandler } from './middlewares/errorHandler.js'
import { originCheck, cleanQuery, sanitizeBody, requireJson } from './middlewares/security.js'
import { apiLimiter } from './middlewares/rateLimit.js'
import { loadSession } from './middlewares/auth.js'
import { allowedOrigins, isProd } from './config/security.js'

const app = express()

// Derrière un reverse proxy (nginx…) en production : IP réelle du client pour le rate limiting
if (isProd) app.set('trust proxy', 1)
app.disable('x-powered-by')

// ======================= API =======================
const api = express.Router()

// En-têtes de sécurité (CSP minimale : l'API ne sert que du JSON et des PDF)
api.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'self'"], baseUri: ["'none'"], formAction: ["'none'"] },
    },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    strictTransportSecurity: isProd,
  }),
)

// CORS : uniquement l'interface autorisée, avec cookies
api.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-File-Name'],
    maxAge: 600,
  }),
)

api.use(apiLimiter)
api.use(originCheck) // anti-CSRF
api.use(requireJson)
// Corps JSON : 1 Mo, sauf l'import de contacts (jusqu'à 2 000 lignes)
const json = express.json({ limit: '1mb', strict: true })
const bigJson = express.json({ limit: '8mb', strict: true })
api.use((req, res, next) => (req.path === '/contacts/import' ? bigJson : json)(req, res, next))
api.use(cookieParser())
api.use(cleanQuery) // anti-pollution de paramètres
api.use(sanitizeBody) // anti-XSS (défense en profondeur)
api.use(loadSession)
// Les réponses de l'API ne doivent jamais être mises en cache (données personnelles)
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
api.use(routes)
api.use(notFound)

app.use('/api', api)

// =============== Interface (production) ===============
// En production, l'API sert aussi l'interface compilée : une seule adresse, pas de CORS à gérer.
const CLIENT_DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist')
const serveClient = process.env.SERVE_CLIENT ? process.env.SERVE_CLIENT === 'true' : isProd

if (serveClient && existsSync(CLIENT_DIST)) {
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          frameSrc: ["'self'"],
          workerSrc: ["'self'"],
          manifestSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          ...(isProd ? { upgradeInsecureRequests: [] } : {}),
        },
      },
      referrerPolicy: { policy: 'no-referrer' },
      strictTransportSecurity: isProd,
    }),
  )
  // Fichiers avec empreinte (assets/) : cache long ; index.html : jamais en cache
  app.use('/assets', express.static(path.join(CLIENT_DIST, 'assets'), { immutable: true, maxAge: '1y', index: false }))
  // Application installable (PWA) : le service worker et le manifeste doivent toujours être frais
  app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h', setHeaders: (res, file) => /(sw\.js|manifest\.webmanifest)$/.test(file) && res.set('Cache-Control', 'no-cache') }))
  // Application monopage : toutes les autres routes renvoient index.html
  app.get('/{*path}', (req, res) => {
    res.set('Cache-Control', 'no-cache')
    res.sendFile(path.join(CLIENT_DIST, 'index.html'))
  })
} else if (serveClient) {
  console.warn(`⚠️  Interface non compilée (${CLIENT_DIST} introuvable) : lancez « npm run build » à la racine`)
}

app.use(notFound)
app.use(errorHandler)

export default app
