import prisma from '../config/db.js'
import { ApiError } from '../utils/ApiError.js'

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatar: true
}

/**
 * Determine whether a user can read a project (ADMIN, owner, or assigned member).
 */
export const hasProjectReadAccess = (project, user) => {
  if (user.role === 'ADMIN') return true
  if (project.ownerId === user.id) return true
  return Array.isArray(project.members) && project.members.some((m) => m.userId === user.id)
}

/**
 * Determine whether a user can manage a project (ADMIN or project owner PM).
 */
export const hasProjectManageAccess = (project, user) => {
  if (user.role === 'ADMIN') return true
  if (user.role === 'PROJECT_MANAGER' && project.ownerId === user.id) return true
  return false
}

/**
 * Create a new project and enroll the creator as a LEAD project member within a transaction.
 */
export const createProject = async (payload, currentUser) => {
  const title = payload.title || payload.name

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        title,
        description: payload.description ?? null,
        department: payload.department ?? null,
        status: payload.status || 'PLANNING',
        priority: payload.priority || 'MEDIUM',
        startDate: new Date(payload.startDate),
        endDate: new Date(payload.endDate),
        ownerId: currentUser.id
      }
    })

    await tx.projectMember.create({
      data: {
        projectId: created.id,
        userId: currentUser.id,
        role: 'LEAD'
      }
    })

    return tx.project.findUnique({
      where: { id: created.id },
      include: {
        owner: { select: SAFE_USER_SELECT },
        members: {
          include: {
            user: { select: SAFE_USER_SELECT }
          }
        },
        _count: {
          select: { tasks: true, risks: true }
        }
      }
    })
  })

  return project
}

/**
 * List projects accessible to the authenticated user with optional filtering.
 */
export const listProjects = async (query, currentUser) => {
  const where = {}

  if (currentUser.role !== 'ADMIN') {
    where.OR = [
      { ownerId: currentUser.id },
      { members: { some: { userId: currentUser.id } } }
    ]
  }

  if (query.status) {
    where.status = query.status
  }
  if (query.priority) {
    where.priority = query.priority
  }
  if (query.search) {
    where.title = {
      contains: query.search,
      mode: 'insensitive'
    }
  }

  const projects = await prisma.project.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      owner: { select: SAFE_USER_SELECT },
      members: {
        include: {
          user: { select: SAFE_USER_SELECT }
        }
      },
      _count: {
        select: { tasks: true, risks: true }
      }
    }
  })

  return projects
}

/**
 * Retrieve detailed information for a specific project after access verification.
 */
export const getProjectById = async (projectId, currentUser) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      owner: { select: SAFE_USER_SELECT },
      members: {
        include: {
          user: { select: SAFE_USER_SELECT }
        },
        orderBy: { joinedAt: 'asc' }
      },
      tasks: {
        orderBy: { dueDate: 'asc' },
        include: {
          assignee: { select: SAFE_USER_SELECT }
        }
      },
      _count: {
        select: { tasks: true, risks: true }
      }
    }
  })

  if (!project) {
    throw new ApiError(404, 'Project not found')
  }

  if (!hasProjectReadAccess(project, currentUser)) {
    throw new ApiError(403, 'Forbidden: You do not have access to this project')
  }

  return project
}

/**
 * Update project fields after validating ownership/admin access and date range consistency.
 */
export const updateProject = async (projectId, payload, currentUser) => {
  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    include: { members: true }
  })

  if (!existing) {
    throw new ApiError(404, 'Project not found')
  }

  if (!hasProjectManageAccess(existing, currentUser)) {
    throw new ApiError(403, 'Forbidden: You do not have permission to update this project')
  }

  const nextStartDate = payload.startDate ? new Date(payload.startDate) : existing.startDate
  const nextEndDate = payload.endDate ? new Date(payload.endDate) : existing.endDate

  if (nextEndDate < nextStartDate) {
    throw new ApiError(400, 'End date cannot be earlier than start date')
  }

  const updateData = {}
  if (payload.title || payload.name) updateData.title = payload.title || payload.name
  if (payload.description !== undefined) updateData.description = payload.description
  if (payload.department !== undefined) updateData.department = payload.department
  if (payload.status !== undefined) updateData.status = payload.status
  if (payload.priority !== undefined) updateData.priority = payload.priority
  if (payload.startDate !== undefined) updateData.startDate = nextStartDate
  if (payload.endDate !== undefined) updateData.endDate = nextEndDate

  const updated = await prisma.project.update({
    where: { id: projectId },
    data: updateData,
    include: {
      owner: { select: SAFE_USER_SELECT },
      members: {
        include: {
          user: { select: SAFE_USER_SELECT }
        }
      },
      _count: {
        select: { tasks: true, risks: true }
      }
    }
  })

  return updated
}

/**
 * Delete a project after verifying ownership or ADMIN privileges.
 */
export const deleteProject = async (projectId, currentUser) => {
  const existing = await prisma.project.findUnique({
    where: { id: projectId }
  })

  if (!existing) {
    throw new ApiError(404, 'Project not found')
  }

  if (!hasProjectManageAccess(existing, currentUser)) {
    throw new ApiError(403, 'Forbidden: You do not have permission to delete this project')
  }

  await prisma.project.delete({
    where: { id: projectId }
  })

  return { id: projectId }
}

/**
 * Assign an existing user to a project while preventing duplicate memberships.
 */
export const addProjectMember = async (projectId, { userId, role }, currentUser) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId }
  })

  if (!project) {
    throw new ApiError(404, 'Project not found')
  }

  if (!hasProjectManageAccess(project, currentUser)) {
    throw new ApiError(403, 'Forbidden: You do not have permission to manage members for this project')
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: userId },
    select: SAFE_USER_SELECT
  })

  if (!targetUser) {
    throw new ApiError(404, 'User not found')
  }

  const existingMembership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId, userId }
    }
  })

  if (existingMembership) {
    throw new ApiError(409, 'User is already assigned to this project')
  }

  const membership = await prisma.projectMember.create({
    data: {
      projectId,
      userId,
      role: role || 'MEMBER'
    },
    include: {
      user: { select: SAFE_USER_SELECT }
    }
  })

  return membership
}

/**
 * List members of a project for authorized project participants or admins.
 */
export const listProjectMembers = async (projectId, currentUser) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: {
        include: {
          user: { select: SAFE_USER_SELECT }
        },
        orderBy: { joinedAt: 'asc' }
      }
    }
  })

  if (!project) {
    throw new ApiError(404, 'Project not found')
  }

  if (!hasProjectReadAccess(project, currentUser)) {
    throw new ApiError(403, 'Forbidden: You do not have access to this project')
  }

  return project.members
}

/**
 * Remove a member from a project with permission and ownership checks.
 */
export const removeProjectMember = async (projectId, targetUserId, currentUser) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId }
  })

  if (!project) {
    throw new ApiError(404, 'Project not found')
  }

  if (!hasProjectManageAccess(project, currentUser)) {
    throw new ApiError(403, 'Forbidden: You do not have permission to remove members from this project')
  }

  if (project.ownerId === targetUserId) {
    throw new ApiError(400, 'Project owner cannot be removed from project membership')
  }

  const existingMembership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId, userId: targetUserId }
    }
  })

  if (!existingMembership) {
    throw new ApiError(404, 'Project membership not found')
  }

  await prisma.projectMember.delete({
    where: {
      projectId_userId: { projectId, userId: targetUserId }
    }
  })

  return { projectId, userId: targetUserId }
}
