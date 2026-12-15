import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scriptRegistry } from '../src/executor.js'
import { apply as installNative } from '../src/native.js'
import { apply as installLibrary } from '../src/plugin.js'
import { getSavedPtcOrigin } from '../src/origin.js'

for (const name of ['run_code', 'ptc_run']) {
  test(name + ' projects saved scripts through the DSH registry and checks revisions', async t => {
    const home = mkdtempSync(join(tmpdir(), 'ptc-registry-'))
    const previous = process.env.DSH_HOME
    process.env.DSH_HOME = home
    t.after(() => {
      if (previous === undefined) delete process.env.DSH_HOME
      else process.env.DSH_HOME = previous
      rmSync(home, { recursive: true, force: true })
    })
    const entries = new Map()
    const programs = []
    const token = Symbol('parent')
    const ctx = {
      get(key) { return this[key] },
      provide(key, value) { this[key] = value },
      tools: {
        register(entry) { entries.set(entry.name, entry) },
        get: key => entries.get(key),
        getAll: () => [...entries.values()],
      },
      on() {}, effect(fn) { fn() },
      workingDirectory: { ensure: () => home },
      ptcRuntime: {
        language: 'typescript',
        resolve: spec => ({ ...spec, timeoutMs: null }),
        async run(spec) {
          programs.push([spec.program, getSavedPtcOrigin({ parent: { token } })?.name])
          return { output: [{ type: 'text', text: 'ok' }] }
        },
      },
    }
    const agent = { ctx, session: { id: 'test', header: { cwd: home } } }
    const exec = { agent, token, signal: new AbortController().signal }
    installLibrary(ctx)
    if (name === 'ptc_run') installNative(ctx, {})
    else {
      const registry = scriptRegistry(ctx, {}, name)
      registry.register(entries.get('ptc_scripts'))
      entries.set(name, registry.get(name))
      assert.ok(ctx.ptcWorkLibrary.hasBinding(agent, 'ptc_scripts'))
      assert.ok(!ctx.ptcWorkLibrary.hasBinding(agent, 'absent'))
    }
    const tool = entries.get(name)
    assert.deepEqual(tool.parameters.required, ['description'])
    const description = 'say hello'
    const saved = await entries.get('ptc_scripts').execute({
      action: 'create', name: 'hello', code: 'console.log(123)', description,
    }, exec)
    const args = { script: 'hello', description, expectedRevision: saved.revision }
    await assert.rejects(tool.execute({ ...args, expectedRevision: 'stale' }, exec), /revision changed/)
    await assert.rejects(tool.execute({ ...args, code: 'bad' }, exec), /either code or script/)
    if (name === 'ptc_run') await assert.rejects(tool.execute(args, { ...exec, parent: { token } }), /directly/)
    await tool.execute(args, exec)
    await tool.execute({ code: 'console.log(456)', description }, exec)
    assert.deepEqual(programs, [['console.log(123)', 'hello'], ['console.log(456)', undefined]])
    assert.equal(getSavedPtcOrigin({ parent: { token } }), undefined)
  })
}
