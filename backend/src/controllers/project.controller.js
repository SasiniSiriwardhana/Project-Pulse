import { asyncHandler } from '../utils/asyncHandler.js'
import { sendSuccess } from '../utils/responseHandler.js'
import * as projectService from '../services/project.service.js'

export const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.body, req.user)
  return sendSuccess(res, { project }, 'Project created successfully', 201)
})

export const listProjects = asyncHandler(async (req, res) => {
  const projects = await projectService.listProjects(req.query, req.user)
  return sendSuccess(res, { projects }, 'Projects retrieved successfully', 200)
})

export const getProjectById = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectById(req.params.id, req.user)
  return sendSuccess(res, { project }, 'Project retrieved successfully', 200)
})

export const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.params.id, req.body, req.user)
  return sendSuccess(res, { project }, 'Project updated successfully', 200)
})

export const deleteProject = asyncHandler(async (req, res) => {
  const result = await projectService.deleteProject(req.params.id, req.user)
  return sendSuccess(res, result, 'Project deleted successfully', 200)
})

export const addProjectMember = asyncHandler(async (req, res) => {
  const member = await projectService.addProjectMember(req.params.id, req.body, req.user)
  return sendSuccess(res, { member }, 'Member assigned to project successfully', 201)
})

export const listProjectMembers = asyncHandler(async (req, res) => {
  const members = await projectService.listProjectMembers(req.params.id, req.user)
  return sendSuccess(res, { members }, 'Project members retrieved successfully', 200)
})

export const removeProjectMember = asyncHandler(async (req, res) => {
  const result = await projectService.removeProjectMember(req.params.id, req.params.userId, req.user)
  return sendSuccess(res, result, 'Project member removed successfully', 200)
})
