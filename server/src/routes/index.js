import { Router } from 'express'
import authRoutes from './authRoutes.js'
import userRoutes from './userRoutes.js'
import contactRoutes from './contactRoutes.js'
import quoteRoutes from './quoteRoutes.js'
import { contactController } from '../controllers/contactController.js'
import { settingsController } from '../controllers/settingsController.js'
import { dashboardController } from '../controllers/dashboardController.js'
import { requireAuth, requireAdmin } from '../middlewares/auth.js'

const router = Router()

// ---- Routes publiques ----
router.get('/health', (req, res) => res.json({ status: 'ok' }))
router.use('/auth', authRoutes)

// ---- Tout le reste exige d'être connecté ----
router.use(requireAuth)
router.get('/dashboard', dashboardController.show)
router.use('/contacts', contactRoutes)
router.delete('/interactions/:id', contactController.removeInteraction)
router.use('/quotes', quoteRoutes)
router.get('/settings', settingsController.show)
router.put('/settings', requireAdmin, settingsController.update)
router.use('/users', userRoutes)

export default router
