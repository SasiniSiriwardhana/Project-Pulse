import { asyncHandler } from '../utils/asyncHandler.js'
import { sendSuccess } from '../utils/responseHandler.js'
import * as taskService from '../services/task.service.js'

export const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.body, req.user)
  return sendSuccess(res, { task }, 'Task created successfully', 201)
})

export const listTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.listTasks(req.query, req.user)
  return sendSuccess(res, { tasks }, 'Tasks retrieved successfully', 200)
})

export const getTaskById = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.params.id, req.user)
  return sendSuccess(res, { task }, 'Task retrieved successfully', 200)
})

export const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.id, req.body, req.user)
  return sendSuccess(res, { task }, 'Task updated successfully', 200)
})

export const deleteTask = asyncHandler(async (req, res) => {
  const result = await taskService.deleteTask(req.params.id, req.user)
  return sendSuccess(res, result, 'Task deleted successfully', 200)
})
