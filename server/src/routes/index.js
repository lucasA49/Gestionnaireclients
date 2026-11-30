import { Router } from 'express'
import authRoutes from './authRoutes.js'
import userRoutes from './userRoutes.js'
import contactRoutes from './contactRoutes.js'
import quoteRoutes from './quoteRoutes.js'
import { contactController } from '../controllers/contactController.js'
import { settingsController } from '../controllers/settingsController.js'
import { dashboardController } from '../controllers/dashboardController.js'
import { backupController } from '../controllers/backupController.js'
import { pool } from '../config/db.js'
import { requireAuth, requireAdmin } from '../middlewares/auth.js'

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

// ---- Tout le reste exige d'être connecté ----
router.use(requireAuth)
router.get('/dashboard', dashboardController.show)
router.use('/contacts', contactRoutes)
router.delete('/interactions/:id', contactController.removeInteraction)
router.use('/quotes', quoteRoutes)
router.get('/settings', settingsController.show)
router.put('/settings', requireAdmin, settingsController.update)
router.post('/settings/test-email', requireAdmin, settingsController.testEmail)
router.use('/users', userRoutes)
router.get('/backups', requireAdmin, backupController.list)
router.post('/backups', requireAdmin, backupController.create)
router.get('/backups/:file', requireAdmin, backupController.download)

export default router
