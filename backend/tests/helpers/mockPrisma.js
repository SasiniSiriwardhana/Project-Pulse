/**
 * In-memory relational Prisma mock for deterministic Supertest integration tests
 * when PostgreSQL is unavailable in local CI/sandbox environments.
 */
export const createMockPrismaStore = () => {
  let idSeq = 1
  const nextId = (prefix) => `${prefix}_${idSeq++}`

  const state = {
    users: [],
    projects: [],
    projectMembers: [],
    tasks: []
  }

  const reset = () => {
    idSeq = 1
    state.users = []
    state.projects = []
    state.projectMembers = []
    state.tasks = []
  }

  const pickFields = (obj, select) => {
    if (!obj) return null
    if (!select) return { ...obj }
    const out = {}
    for (const [key, val] of Object.entries(select)) {
      if (val === true && key in obj) out[key] = obj[key]
    }
    return out
  }

  const hydrateProject = (proj, include) => {
    if (!proj) return null
    const result = { ...proj }
    if (include?.owner) {
      const owner = state.users.find((u) => u.id === proj.ownerId)
      result.owner = pickFields(owner, include.owner.select)
    }
    if (include?.members) {
      const members = state.projectMembers
        .filter((m) => m.projectId === proj.id)
        .map((m) => {
          const item = { ...m }
          if (include.members.include?.user) {
            const u = state.users.find((usr) => usr.id === m.userId)
            item.user = pickFields(u, include.members.include.user.select)
          }
          return item
        })
      result.members = members
    }
    if (include?.tasks) {
      result.tasks = state.tasks
        .filter((t) => t.projectId === proj.id)
        .map((t) => {
          const item = { ...t }
          if (include.tasks.include?.assignee) {
            const u = state.users.find((usr) => usr.id === t.assigneeId)
            item.assignee = pickFields(u, include.tasks.include.assignee.select)
          }
          return item
        })
    }
    if (include?._count) {
      result._count = {
        tasks: state.tasks.filter((t) => t.projectId === proj.id).length,
        risks: 0
      }
    }
    return result
  }

  const hydrateTask = (task, include) => {
    if (!task) return null
    const result = { ...task }
    if (include?.project) {
      const proj = state.projects.find((p) => p.id === task.projectId)
      result.project = include.project.include
        ? hydrateProject(proj, include.project.include)
        : pickFields(proj, include.project.select)
    }
    if (include?.assignee) {
      const u = state.users.find((usr) => usr.id === task.assigneeId)
      result.assignee = pickFields(u, include.assignee.select)
    }
    if (include?.createdBy) {
      const u = state.users.find((usr) => usr.id === task.createdById)
      result.createdBy = pickFields(u, include.createdBy.select)
    }
    return result
  }

  const prismaMock = {
    $connect: async () => {},
    $disconnect: async () => {},
    $transaction: async (callback) => callback(prismaMock),
    user: {
      findUnique: async ({ where, select }) => {
        const user = state.users.find(
          (u) => (where.id && u.id === where.id) || (where.email && u.email === where.email)
        )
        return pickFields(user, select)
      },
      create: async ({ data, select }) => {
        const now = new Date()
        const user = {
          id: data.id || nextId('usr'),
          avatar: null,
          role: 'TEAM_MEMBER',
          createdAt: now,
          updatedAt: now,
          ...data
        }
        state.users.push(user)
        return pickFields(user, select)
      }
    },
    project: {
      create: async ({ data }) => {
        const now = new Date()
        const project = {
          id: nextId('prj'),
          description: null,
          department: null,
          status: 'PLANNING',
          priority: 'MEDIUM',
          health: 'HEALTHY',
          progress: 0,
          createdAt: now,
          updatedAt: now,
          ...data
        }
        state.projects.push(project)
        return { ...project }
      },
      findMany: async ({ where, include }) => {
        const list = state.projects.filter((p) => {
          if (where?.status && p.status !== where.status) return false
          if (where?.priority && p.priority !== where.priority) return false
          if (where?.title?.contains && !p.title.toLowerCase().includes(where.title.contains.toLowerCase())) {
            return false
          }
          if (where?.OR) {
            return where.OR.some((cond) => {
              if (cond.ownerId && p.ownerId === cond.ownerId) return true
              if (cond.members?.some?.userId) {
                return state.projectMembers.some(
                  (m) => m.projectId === p.id && m.userId === cond.members.some.userId
                )
              }
              return false
            })
          }
          return true
        })
        return list.map((p) => hydrateProject(p, include))
      },
      findUnique: async ({ where, include }) => {
        const proj = state.projects.find((p) => p.id === where.id)
        return hydrateProject(proj, include)
      },
      update: async ({ where, data, include }) => {
        const idx = state.projects.findIndex((p) => p.id === where.id)
        if (idx === -1) return null
        state.projects[idx] = { ...state.projects[idx], ...data, updatedAt: new Date() }
        return hydrateProject(state.projects[idx], include)
      },
      delete: async ({ where }) => {
        const idx = state.projects.findIndex((p) => p.id === where.id)
        if (idx === -1) return null
        const [removed] = state.projects.splice(idx, 1)
        state.projectMembers = state.projectMembers.filter((m) => m.projectId !== where.id)
        state.tasks = state.tasks.filter((t) => t.projectId !== where.id)
        return removed
      }
    },
    projectMember: {
      findUnique: async ({ where }) => {
        if (where.projectId_userId) {
          return (
            state.projectMembers.find(
              (m) =>
                m.projectId === where.projectId_userId.projectId &&
                m.userId === where.projectId_userId.userId
            ) || null
          )
        }
        return state.projectMembers.find((m) => m.id === where.id) || null
      },
      create: async ({ data, include }) => {
        const member = {
          id: nextId('mem'),
          role: 'MEMBER',
          joinedAt: new Date(),
          ...data
        }
        state.projectMembers.push(member)
        const result = { ...member }
        if (include?.user) {
          const u = state.users.find((usr) => usr.id === member.userId)
          result.user = pickFields(u, include.user.select)
        }
        return result
      },
      delete: async ({ where }) => {
        const idx = state.projectMembers.findIndex(
          (m) =>
            m.projectId === where.projectId_userId.projectId &&
            m.userId === where.projectId_userId.userId
        )
        if (idx === -1) return null
        const [removed] = state.projectMembers.splice(idx, 1)
        return removed
      }
    },
    task: {
      create: async ({ data, include }) => {
        const now = new Date()
        const task = {
          id: nextId('tsk'),
          description: null,
          priority: 'MEDIUM',
          status: 'TODO',
          assigneeId: null,
          createdById: null,
          createdAt: now,
          updatedAt: now,
          ...data
        }
        state.tasks.push(task)
        return hydrateTask(task, include)
      },
      findMany: async ({ where, include }) => {
        const list = state.tasks.filter((t) => {
          if (where?.projectId && t.projectId !== where.projectId) return false
          if (where?.status && t.status !== where.status) return false
          if (where?.priority && t.priority !== where.priority) return false
          if (where?.assigneeId && t.assigneeId !== where.assigneeId) return false
          if (where?.project?.OR) {
            const proj = state.projects.find((p) => p.id === t.projectId)
            if (!proj) return false
            return where.project.OR.some((cond) => {
              if (cond.ownerId && proj.ownerId === cond.ownerId) return true
              if (cond.members?.some?.userId) {
                return state.projectMembers.some(
                  (m) => m.projectId === proj.id && m.userId === cond.members.some.userId
                )
              }
              return false
            })
          }
          return true
        })
        return list.map((t) => hydrateTask(t, include))
      },
      findUnique: async ({ where, include }) => {
        const task = state.tasks.find((t) => t.id === where.id)
        return hydrateTask(task, include)
      },
      update: async ({ where, data, include }) => {
        const idx = state.tasks.findIndex((t) => t.id === where.id)
        if (idx === -1) return null
        state.tasks[idx] = { ...state.tasks[idx], ...data, updatedAt: new Date() }
        return hydrateTask(state.tasks[idx], include)
      },
      delete: async ({ where }) => {
        const idx = state.tasks.findIndex((t) => t.id === where.id)
        if (idx === -1) return null
        const [removed] = state.tasks.splice(idx, 1)
        return removed
      }
    }
  }

  return { state, reset, prismaMock }
}
