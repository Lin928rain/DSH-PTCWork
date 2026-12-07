import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url))

test('the CLI shares a persistent library without mixing same-name project scripts', t => {
  const home = mkdtempSync(join(tmpdir(), 'ptcwork-test-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const first = mkdirSync(join(home, 'first'), { recursive: true })
  const second = mkdirSync(join(home, 'second'), { recursive: true })

  function run(cwd, args, { code, failure } = {}) {
    const result = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', cli, ...args], {
      cwd, env: { ...process.env, DSH_HOME: home }, encoding: 'utf8', input: code,
    })
    assert.ifError(result.error)
    assert.equal(result.status, failure ? 1 : 0, result.stderr)
    if (failure) {
      assert.match(result.stderr, failure)
      return
    }
    return JSON.parse(result.stdout)
  }

  const create = ['create', 'build', '--description', 'Example', '--file', '-']
  const source = 'console.log("第一项")\n'
  const script = run(first, create, { code: source })
  run(first, create, { code: 'console.log("duplicate")', failure: /already exists/ })
  run(second, ['get', 'build'], { failure: /was not found/ })
  run(second, create, { code: 'console.log("second")' })
  assert.equal(run(second, ['projects']).length, 2)
  assert.equal(run(second, ['get', 'build', '--project-id', script.project]).code, source)

  const edited = run(first, ['update', 'build', '--revision', script.revision,
    '--description', 'Edited', '--file', '-'], { code: 'console.log("modified")' })
  assert.notEqual(edited.revision, script.revision)
  assert.equal(edited.createdAt, script.createdAt)
  assert.equal(edited.creator, 'user')
  run(first, ['delete', 'build', '--revision', script.revision], { failure: /revision changed/ })
  run(first, ['delete', 'build', '--revision', edited.revision])
  assert.deepEqual(run(first, ['list']).scripts, [])
  assert.equal(run(second, ['get', 'build']).code, 'console.log("second")')
})
