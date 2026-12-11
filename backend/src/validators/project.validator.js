import { z } from 'zod'

const PROJECT_STATUSES = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']
const PROJECT_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
const PROJECT_ROLES = ['LEAD', 'DEVELOPER', 'DESIGNER', 'QA', 'MEMBER']

const isoDateSchema = z
  .string({ required_error: 'Date is required' })
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date format (expected ISO date string)'
  })

export const createProjectSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(2).max(150).optional(),
      name: z.string().trim().min(2).max(150).optional(),
      description: z.string().trim().max(2000).optional(),
      department: z.string().trim().max(100).optional(),
      status: z.enum(PROJECT_STATUSES).optional(),
      priority: z.enum(PROJECT_PRIORITIES).optional(),
      startDate: isoDateSchema,
      endDate: isoDateSchema
    })
    .refine((data) => Boolean(data.title || data.name), {
      message: 'Project title is required',
      path: ['title']
    })
    .refine((data) => new Date(data.endDate) >= new Date(data.startDate), {
      message: 'End date cannot be earlier than start date',
      path: ['endDate']
    })
})

export const updateProjectSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Project ID is required')
  }),
  body: z
    .object({
      title: z.string().trim().min(2).max(150).optional(),
      name: z.string().trim().min(2).max(150).optional(),
      description: z.string().trim().max(2000).nullable().optional(),
      department: z.string().trim().max(100).nullable().optional(),
      status: z.enum(PROJECT_STATUSES).optional(),
      priority: z.enum(PROJECT_PRIORITIES).optional(),
      startDate: isoDateSchema.optional(),
      endDate: isoDateSchema.optional()
    })
    .refine(
      (data) => {
        if (data.startDate && data.endDate) {
          return new Date(data.endDate) >= new Date(data.startDate)
        }
        return true
      },
      {
        message: 'End date cannot be earlier than start date',
        path: ['endDate']
      }
    )
})

export const projectIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Project ID is required')
  })
})

export const addProjectMemberSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Project ID is required')
  }),
  body: z.object({
    userId: z.string({ required_error: 'userId is required' }).min(1, 'userId is required'),
    role: z.enum(PROJECT_ROLES).optional()
  })
})

export const removeProjectMemberSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Project ID is required'),
    userId: z.string().min(1, 'User ID is required')
  })
})
