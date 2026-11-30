import { Router } from 'express'
import contactRoutes from './contactRoutes.js'
import quoteRoutes from './quoteRoutes.js'
import { contactController } from '../controllers/contactController.js'
import { settingsController } from '../controllers/settingsController.js'
import { dashboardController } from '../controllers/dashboardController.js'

const router = Router()

router.get('/health', (req, res) => res.json({ status: 'ok' }))
router.get('/dashboard', dashboardController.show)
router.use('/contacts', contactRoutes)
router.delete('/interactions/:id', contactController.removeInteraction)
router.use('/quotes', quoteRoutes)
router.get('/settings', settingsController.show)
router.put('/settings', settingsController.update)

export default router
