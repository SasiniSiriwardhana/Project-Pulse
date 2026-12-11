import { z } from 'zod'

const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT']
const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED']

const isoDateSchema = z
  .string({ required_error: 'Due date is required' })
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid due date format (expected ISO date string)'
  })

export const createTaskSchema = z.object({
  body: z.object({
    title: z
      .string({ required_error: 'Task title is required' })
      .trim()
      .min(2, 'Task title must be at least 2 characters')
      .max(200, 'Task title must be at most 200 characters'),
    description: z.string().trim().max(2000).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    dueDate: isoDateSchema,
    projectId: z.string({ required_error: 'projectId is required' }).min(1, 'projectId is required'),
    assigneeId: z.string().min(1).nullable().optional(),
    assignedToId: z.string().min(1).nullable().optional()
  })
})

export const updateTaskSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Task ID is required')
  }),
  body: z.object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    dueDate: isoDateSchema.optional(),
    assigneeId: z.string().min(1).nullable().optional(),
    assignedToId: z.string().min(1).nullable().optional()
  })
})

export const taskIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Task ID is required')
  })
})
