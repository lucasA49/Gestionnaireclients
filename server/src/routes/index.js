import { Router } from 'express'
import express from 'express'
import authRoutes from './authRoutes.js'
import userRoutes from './userRoutes.js'
import contactRoutes from './contactRoutes.js'
import quoteRoutes from './quoteRoutes.js'
import { contactController } from '../controllers/contactController.js'
import { settingsController } from '../controllers/settingsController.js'
import { dashboardController } from '../controllers/dashboardController.js'
import { backupController } from '../controllers/backupController.js'
import { catalogController } from '../controllers/catalogController.js'
import { templateController } from '../controllers/templateController.js'
import { documentController } from '../controllers/documentController.js'
import { searchController } from '../controllers/searchController.js'
import { statsController } from '../controllers/statsController.js'
import { activityController } from '../controllers/activityController.js'
import { userController } from '../controllers/userController.js'
import { tagController } from '../controllers/tagController.js'
import { notificationController as notif } from '../controllers/notificationController.js'
import { pool } from '../config/db.js'
import { requireAuth, requireAdmin } from '../middlewares/auth.js'
import { forgotLimiter, uploadLimiter, calendarLimiter } from '../middlewares/rateLimit.js'
import { MAX_UPLOAD_BYTES } from '../services/fileStorage.js'

const router = Router()

// ---- Routes publiques ----
// Supervision : vérifie aussi que la base répond
router.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ status: 'ok' })
  } catch {
    res.status(503).json({ status: 'error', database: 'indisponible' })
  }
})
router.use('/auth', authRoutes)
// Abonnement agenda : lu par Google Agenda / Apple / Outlook, sans session (le jeton secret fait office de clé)
router.get('/calendar/:token', calendarLimiter, notif.calendarFeed)

// ---- Tout le reste exige d'être connecté ----
router.use(requireAuth)
router.get('/dashboard', dashboardController.show)
router.get('/stats', statsController.show)
router.get('/search', searchController.search)

// Documents : envoi en corps brut (voir documentController.upload). La session est vérifiée AVANT
// la lecture du fichier (requireAuth ci-dessus) : un visiteur anonyme ne peut rien envoyer.
router.post(
  '/contacts/:id/documents',
  uploadLimiter,
  express.raw({ type: () => true, limit: MAX_UPLOAD_BYTES }),
  documentController.upload,
)
router.get('/contacts/:id/documents', documentController.list)
router.get('/contacts/:id/activity', activityController.forContact)
router.get('/documents/:id', documentController.download)
router.delete('/documents/:id', documentController.remove)

router.use('/contacts', contactRoutes)
router.delete('/interactions/:id', contactController.removeInteraction)
router.use('/quotes', quoteRoutes)

// Catalogue : consultable par tous, modifiable par les administrateurs (politique tarifaire)
router.get('/catalog', catalogController.list)
router.post('/catalog', requireAdmin, catalogController.create)
router.put('/catalog/:id', requireAdmin, catalogController.update)
router.delete('/catalog/:id', requireAdmin, catalogController.remove)

// Modèles de messages : partagés par toute l'équipe
router.get('/templates', templateController.list)
router.post('/templates', templateController.create)
router.put('/templates/:id', templateController.update)
router.delete('/templates/:id', templateController.remove)

router.get('/settings', settingsController.show)
router.put('/settings', requireAdmin, settingsController.update)
router.post('/settings/test-email', requireAdmin, settingsController.testEmail)
router.post('/me/digest-preview', forgotLimiter, settingsController.testDigest)

// Étiquettes : partagées par toute l'équipe
router.get('/tags', tagController.list)
router.post('/tags', tagController.create)
router.put('/tags/:id', tagController.update)
router.delete('/tags/:id', tagController.remove)

// Notifications push et agenda de l'utilisateur connecté
router.get('/me/push', notif.pushStatus)
router.post('/me/push', notif.subscribe)
router.post('/me/push/unsubscribe', notif.unsubscribe)
router.post('/me/push/test', forgotLimiter, notif.testPush)
router.get('/me/calendar', notif.calendarStatus)
router.post('/me/calendar', notif.calendarCreate)
router.delete('/me/calendar', notif.calendarRevoke)

router.get('/team', userController.directory) // annuaire : attribuer un contact à un collègue
router.use('/users', userRoutes)
router.get('/activity', requireAdmin, activityController.list)
router.get('/backups', requireAdmin, backupController.list)
router.post('/backups', requireAdmin, backupController.create)
router.get('/backups/:file', requireAdmin, backupController.download)

export default router
