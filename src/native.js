import { Config, scriptRegistry } from './executor.js'

export { Config }
export const name = 'ptcwork-native'
export const inject = ['tools', 'systemPrompt', 'ptcRuntime']

export function apply(ctx, config) {
  const registry = scriptRegistry(ctx, config, 'ptc_run')
  // Resolve bindings for the calling Agent, excluding the outer entry itself.
  ctx.effect(() => registry.include({
    get: (name, scope) => name === 'ptc_run' ? undefined : ctx.tools.get(name, scope),
    getAll: scope => ctx.tools.getAll(scope).filter(tool => tool.name !== 'ptc_run'),
  }), 'ptcwork-native.bindings')
  ctx.tools.register(registry.get('ptc_run'))
}
