import { hasBinding } from './bindings.js'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { projectForAgent, scriptName, withLibrary } from './store.js'

export const name = 'ptcwork-library'
export const inject = ['tools']

const actions = {
  projects: [],
  list: ['project'],
  get: ['name', 'project'],
  create: ['name', 'description', 'code'],
  update: ['name', 'project', 'revision', 'description', 'code'],
  delete: ['name', 'project', 'revision'],
}

export function apply(ctx) {
  ctx.provide('ptcWorkLibrary', Object.freeze({
    version: 1,
    hasBinding,
    catalog: () => withLibrary(library => library.projects().map(({ id, path }) => ({
      id, path, scripts: library.list(id).map(({ name, description }) => ({ name, description })),
    }))),
    resolve(agent, project, name) {
      const target = project ?? projectForAgent(agent).id
      return withLibrary(library => {
        const { revision, description } = library.get(target, scriptName(name))
        return { project: target, name, revision, description }
      })
    },
  }))
  ctx.tools.register(defineTool({
    name: 'ptc_scripts',
    description: 'Manage reusable PTC scripts. Save useful TypeScript run_code programs with create so they can be called in later sessions. '
      + 'list defaults to this project, get reads source and revision, and projects lists project IDs. '
      + 'update replaces the description and source. update and delete require the revision from list or get. '
      + 'To execute a saved script, use run_code in PTC mode or ptc_run when available in Native mode. '
      + 'Pass script, description and an optional project ID.',
    parameters: {
      action: { type: 'string', required: true, enum: Object.keys(actions), description: 'Library operation.' },
      name: { type: 'string', description: 'Script name, required for get, create, update and delete.' },
      project: { type: 'string', description: 'Explicit project ID for list, get, update or delete. Defaults to this project.' },
      description: { type: 'string', description: 'Script summary for create and update.' },
      code: { type: 'string', description: 'Complete TypeScript run_code source for create and update.' },
      revision: { type: 'string', description: 'Expected current revision for update and delete.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute({ action, name, project, description, code, revision, ...extra }, exec) {
      const fields = { name, project, description, code, revision, ...extra }
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined && !actions[action].includes(key)) {
          throw new Error(`"${key}" is not accepted by the "${action}" action.`)
        }
      }
      for (const key of actions[action]) {
        if (key !== 'project' && fields[key] === undefined) {
          throw new Error(`"${key}" is required for the "${action}" action.`)
        }
      }
      exec.signal.throwIfAborted()
      return withLibrary(library => {
        if (action === 'projects') return library.projects()
        if (action === 'create') {
          return library.create(projectForAgent(exec.agent), name, description, code, `session:${exec.agent.session.id}`)
        }
        const target = project ?? projectForAgent(exec.agent).id
        switch (action) {
          case 'list': return { project: target, scripts: library.list(target) }
          case 'get': return library.get(target, name)
          case 'update': return library.update(target, name, revision, description, code)
          case 'delete': return library.delete(target, name, revision)
        }
      })
    },
  }))
}
