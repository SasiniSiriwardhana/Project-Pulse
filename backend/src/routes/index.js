import { Router } from 'express'
import healthRoutes from './healthRoutes.js'
import authRoutes from './auth.routes.js'
import projectRoutes from './project.routes.js'
import taskRoutes from './task.routes.js'

const router = Router()

// Mount sub-routers
router.use('/health', healthRoutes)
router.use('/auth', authRoutes)
router.use('/projects', projectRoutes)
router.use('/tasks', taskRoutes)

export default router
