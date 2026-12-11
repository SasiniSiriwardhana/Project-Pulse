import prisma from '../config/db.js'
import { ApiError } from '../utils/ApiError.js'
import { hasProjectReadAccess } from './project.service.js'

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true
}

const isAuthorizedTaskManager = (project, user) => {
  if (user.role === 'ADMIN') return true
  if (user.role !== 'PROJECT_MANAGER') return false
  if (project.ownerId === user.id) return true
  return Array.isArray(project.members) && project.members.some((m) => m.userId === user.id)
}

const verifyAssigneeMembership = async (project, assigneeId) => {
  if (!assigneeId) return

  const targetUser = await prisma.user.findUnique({
    where: { id: assigneeId },
    select: { id: true }
  })

  if (!targetUser) {
    throw new ApiError(404, 'Assigned user not found')
  }

  const isOwner = project.ownerId === assigneeId
  const isMember = Array.isArray(project.members) && project.members.some((m) => m.userId === assigneeId)

  if (!isOwner && !isMember) {
    throw new ApiError(400, 'Assigned user must belong to the project')
  }
}

/**
 * Create a new task inside an authorized project and validate assignee membership.
 */
export const createTask = async (payload, currentUser) => {
  const project = await prisma.project.findUnique({
    where: { id: payload.projectId },
    include: { members: true }
  })

  if (!project) {
    throw new ApiError(404, 'Project not found')
  }

  if (!isAuthorizedTaskManager(project, currentUser)) {
    throw new ApiError(403, 'Forbidden: You do not have permission to create tasks in this project')
  }

  const resolvedAssigneeId = payload.assigneeId !== undefined ? payload.assigneeId : payload.assignedToId

  if (resolvedAssigneeId) {
    await verifyAssigneeMembership(project, resolvedAssigneeId)
  }

  const task = await prisma.task.create({
    data: {
      title: payload.title,
      description: payload.description ?? null,
      priority: payload.priority || 'MEDIUM',
      status: payload.status || 'TODO',
      dueDate: new Date(payload.dueDate),
      projectId: payload.projectId,
      assigneeId: resolvedAssigneeId ?? null,
      createdById: currentUser.id
    },
    include: {
      project: { select: { id: true, title: true, status: true } },
      assignee: { select: SAFE_USER_SELECT },
      createdBy: { select: SAFE_USER_SELECT }
    }
  })

  return task
}

/**
 * List tasks accessible to the authenticated user with optional project/status/priority/assignee filters.
 */
export const listTasks = async (query, currentUser) => {
  const where = {}

  if (query.projectId) {
    const project = await prisma.project.findUnique({
      where: { id: query.projectId },
      include: { members: true }
    })

    if (!project) {
      throw new ApiError(404, 'Project not found')
    }

    if (!hasProjectReadAccess(project, currentUser)) {
      throw new ApiError(403, 'Forbidden: You do not have access to tasks in this project')
    }

    where.projectId = query.projectId
  } else if (currentUser.role !== 'ADMIN') {
    where.project = {
      OR: [
        { ownerId: currentUser.id },
        { members: { some: { userId: currentUser.id } } }
      ]
    }
  }

  if (query.status) where.status = query.status
  if (query.priority) where.priority = query.priority
  if (query.assigneeId) where.assigneeId = query.assigneeId

  const tasks = await prisma.task.findMany({
    where,
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    include: {
      project: { select: { id: true, title: true, status: true } },
      assignee: { select: SAFE_USER_SELECT },
      createdBy: { select: SAFE_USER_SELECT }
    }
  })

  return tasks
}

/**
 * Retrieve a single task with project membership/ownership access checks.
 */
export const getTaskById = async (taskId, currentUser) => {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: {
        include: { members: true }
      },
      assignee: { select: SAFE_USER_SELECT },
      createdBy: { select: SAFE_USER_SELECT }
    }
  })

  if (!task) {
    throw new ApiError(404, 'Task not found')
  }

  if (!hasProjectReadAccess(task.project, currentUser) && task.assigneeId !== currentUser.id) {
    throw new ApiError(403, 'Forbidden: You do not have access to this task')
  }

  const { members: _members, ...projectSummary } = task.project
  return {
    ...task,
    project: {
      id: projectSummary.id,
      title: projectSummary.title,
      status: projectSummary.status
    }
  }
}

/**
 * Update task details with role-specific permission enforcement.
 */
export const updateTask = async (taskId, payload, currentUser) => {
  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: {
        include: { members: true }
      }
    }
  })

  if (!existing) {
    throw new ApiError(404, 'Task not found')
  }

  const isManager = isAuthorizedTaskManager(existing.project, currentUser)

  if (!isManager) {
    if (currentUser.role !== 'TEAM_MEMBER' || existing.assigneeId !== currentUser.id) {
      throw new ApiError(403, 'Forbidden: You do not have permission to update this task')
    }

    const restrictedFieldsAttempted =
      payload.title !== undefined ||
      payload.priority !== undefined ||
      payload.dueDate !== undefined ||
      payload.assigneeId !== undefined ||
      payload.assignedToId !== undefined

    if (restrictedFieldsAttempted) {
      throw new ApiError(
        403,
        'Forbidden: Team members can only update status and description of their assigned tasks'
      )
    }
  }

  const updateData = {}
  if (payload.status !== undefined) updateData.status = payload.status
  if (payload.description !== undefined) updateData.description = payload.description

  if (isManager) {
    if (payload.title !== undefined) updateData.title = payload.title
    if (payload.priority !== undefined) updateData.priority = payload.priority
    if (payload.dueDate !== undefined) updateData.dueDate = new Date(payload.dueDate)

    const resolvedAssigneeId = payload.assigneeId !== undefined ? payload.assigneeId : payload.assignedToId
    if (resolvedAssigneeId !== undefined) {
      if (resolvedAssigneeId !== null) {
        await verifyAssigneeMembership(existing.project, resolvedAssigneeId)
      }
      updateData.assigneeId = resolvedAssigneeId
    }
  }

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: updateData,
    include: {
      project: { select: { id: true, title: true, status: true } },
      assignee: { select: SAFE_USER_SELECT },
      createdBy: { select: SAFE_USER_SELECT }
    }
  })

  return updated
}

/**
 * Delete a task if the user is an ADMIN or authorized PROJECT_MANAGER of the project.
 */
export const deleteTask = async (taskId, currentUser) => {
  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: {
        include: { members: true }
      }
    }
  })

  if (!existing) {
    throw new ApiError(404, 'Task not found')
  }

  if (!isAuthorizedTaskManager(existing.project, currentUser)) {
    throw new ApiError(403, 'Forbidden: You do not have permission to delete this task')
  }

  await prisma.task.delete({
    where: { id: taskId }
  })

  return { id: taskId }
}
