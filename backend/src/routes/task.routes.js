import { Router } from 'express'
import * as taskController from '../controllers/task.controller.js'
import { verifyToken } from '../middleware/auth.middleware.js'
import { requireRole } from '../middleware/role.middleware.js'
import { validate } from '../middleware/validate.middleware.js'
import {
  createTaskSchema,
  updateTaskSchema,
  taskIdParamSchema
} from '../validators/task.validator.js'

const router = Router()

router.use(verifyToken)

router.post(
  '/',
  requireRole('ADMIN', 'PROJECT_MANAGER'),
  validate(createTaskSchema),
  taskController.createTask
)

router.get('/', taskController.listTasks)

router.get(
  '/:id',
  validate(taskIdParamSchema),
  taskController.getTaskById
)

router.put(
  '/:id',
  validate(updateTaskSchema),
  taskController.updateTask
)

router.patch(
  '/:id/status',
  validate(updateTaskSchema),
  taskController.updateTask
)

router.delete(
  '/:id',
  requireRole('ADMIN', 'PROJECT_MANAGER'),
  validate(taskIdParamSchema),
  taskController.deleteTask
)

export default router
