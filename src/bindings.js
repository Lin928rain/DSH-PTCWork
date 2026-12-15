const registries = new WeakMap()

export function registerBindings(entry, registry) {
  registries.set(entry, registry)
}

// Scheduled workers must respect the original Agent's scoped binding list.
export function hasBinding(agent, name) {
  let entry = agent.ctx.get('tools')?.get('run_code', agent)
  while (entry) {
    const registry = registries.get(entry)
    if (registry) return registry.bindings(agent).some(tool => tool.name === name)
    entry = entry.origin
  }
  return false
}
