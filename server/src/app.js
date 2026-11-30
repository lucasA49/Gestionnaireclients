import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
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

// En-têtes de sécurité HTTP (CSP stricte : l'API ne sert que du JSON et des PDF)
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'self'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    strictTransportSecurity: isProd,
  }),
)

// CORS : uniquement l'interface autorisée, avec cookies
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
  }),
)

app.use('/api', apiLimiter)
app.use(originCheck) // anti-CSRF
app.use(requireJson)
app.use(express.json({ limit: '1mb', strict: true }))
app.use(cookieParser())
app.use(cleanQuery) // anti-pollution de paramètres
app.use(sanitizeBody) // anti-XSS (défense en profondeur)
app.use(loadSession)

// Les réponses de l'API ne doivent jamais être mises en cache (données personnelles)
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

app.use('/api', routes)

app.use(notFound)
app.use(errorHandler)

export default app
