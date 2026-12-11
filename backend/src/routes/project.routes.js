import { Router } from 'express'
import * as projectController from '../controllers/project.controller.js'
import { verifyToken } from '../middleware/auth.middleware.js'
import { requireRole } from '../middleware/role.middleware.js'
import { validate } from '../middleware/validate.middleware.js'
import {
  createProjectSchema,
  updateProjectSchema,
  projectIdParamSchema,
  addProjectMemberSchema,
  removeProjectMemberSchema
} from '../validators/project.validator.js'

const router = Router()

router.use(verifyToken)

router.post(
  '/',
  requireRole('ADMIN', 'PROJECT_MANAGER'),
  validate(createProjectSchema),
  projectController.createProject
)

router.get('/', projectController.listProjects)

router.get(
  '/:id',
  validate(projectIdParamSchema),
  projectController.getProjectById
)

router.put(
  '/:id',
  requireRole('ADMIN', 'PROJECT_MANAGER'),
  validate(updateProjectSchema),
  projectController.updateProject
)

router.delete(
  '/:id',
  requireRole('ADMIN', 'PROJECT_MANAGER'),
  validate(projectIdParamSchema),
  projectController.deleteProject
)

router.post(
  '/:id/members',
  requireRole('ADMIN', 'PROJECT_MANAGER'),
  validate(addProjectMemberSchema),
  projectController.addProjectMember
)

router.get(
  '/:id/members',
  validate(projectIdParamSchema),
  projectController.listProjectMembers
)

router.delete(
  '/:id/members/:userId',
  requireRole('ADMIN', 'PROJECT_MANAGER'),
  validate(removeProjectMemberSchema),
  projectController.removeProjectMember
)

export default router
