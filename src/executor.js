import { registerBindings } from './bindings.js'
import { PtcToolRegistry } from '@deepseek-ai/dsh-tool-registry-ptc'
import { ToolArgsError } from '@deepseek-ai/dsh-tools'
import { runWithSavedPtcOrigin } from './execution-origin.js'
import { projectForAgent, scriptName, withLibrary } from './store.js'

export const Config = PtcToolRegistry.Config
export const name = 'ptcwork-executor'
export const inject = ['tools', 'systemPrompt', 'ptcRuntime']

export function apply(ctx, config) {
  scriptRegistry(ctx, config, 'run_code').mountRoot()
}

export function scriptRegistry(ctx, config, name) {
  const registry = new PtcToolRegistry(ctx, { name, config, host: 'bound' })
  // Keep the registry's entry identity for SDK declarations and visibility checks.
  const entry = registry.get(name)
  const transport = Object.defineProperties({}, Object.getOwnPropertyDescriptors(entry))
  Object.defineProperties(entry, Object.getOwnPropertyDescriptors(decorate(transport, ctx)))
  registerBindings(entry, registry)
  return registry
}

function decorate(transport, ctx) {
  return {
    get description() {
      const help = transport.name === 'ptc_run'
        ? transport.description.replace('per the declarations in the system prompt', 'using the tools in this session')
          + ' Call ptc_run directly, outside the program.'
        : transport.description
      return help + ' To execute a saved TypeScript PTC script, provide script and description instead of code. '
        + 'The script is looked up in the calling session’s original project. '
        + 'Supply project to use another project’s script by its ID from ptc_scripts.'
    },
    get parameters() {
      const native = transport.parameters
      return {
        ...native,
        required: native.required.filter(key => key !== 'code'),
        properties: {
          ...native.properties,
          script: { type: 'string', description: 'Saved PTC script name. Provide either script or code.' },
          project: { type: 'string', description: 'Explicit source project ID for a saved script. Optional.' },
          expectedRevision: { type: 'string', description: 'If supplied, execute only this revision of a saved script.' },
        },
      }
    },
    async execute(args, exec) {
      if (transport.name === 'ptc_run' && exec.parent !== undefined) {
        throw new ToolArgsError(['call ptc_run directly, outside the program'])
      }
      if (!args || typeof args !== 'object' || Array.isArray(args)) return transport.execute(args, exec)
      const { script, project, expectedRevision, ...native } = args
      if (script === undefined) {
        if (project !== undefined || expectedRevision !== undefined) throw new ToolArgsError(['project and expectedRevision require script'])
        return transport.execute(args, exec)
      }
      if (native.code !== undefined) throw new ToolArgsError(['provide either code or script'])
      if (!exec.agent) throw new Error('Saved PTC scripts require an Agent session.')
      if (ctx.ptcRuntime.language !== 'typescript') {
        throw new Error('Saved PTC scripts require a TypeScript PTC runtime.')
      }
      exec.signal.throwIfAborted()
      const target = project === undefined ? projectForAgent(exec.agent).id : project
      const saved = withLibrary(library => library.get(target, scriptName(script)))
      if (expectedRevision !== undefined && expectedRevision !== saved.revision) {
        throw new Error('The saved PTC script revision changed. Reload the script before running it.')
      }
      const origin = { name: saved.name, project: saved.project, revision: saved.revision }
      return runWithSavedPtcOrigin(exec.token, origin, () => transport.execute({ ...native, code: saved.code }, exec))
    },
    presentCall(args) {
      if (typeof args?.script !== 'string' || typeof args.description !== 'string') {
        return transport.presentCall?.(args)
      }
      return {
        card: 'generic',
        kind: 'execute',
        title: args.description,
        rawInput: typeof args.project === 'string' ? `${args.project}/${args.script}` : args.script,
      }
    },
  }
}
