import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getSavedPtcOrigin } from 'dsh-ptcwork/origin'
import { runWithSavedPtcOrigin } from '../src/execution-origin.js'

test('only tools under the matching saved run can read its origin', async () => {
  const first = { parent: Symbol('saved run') }
  const second = { parent: Symbol('another saved run') }
  const inline = { parent: Symbol('inline run') }
  const metadata = { name: 'hello', project: 'a', revision: 'rev-a' }
  const other = { name: 'hello', project: 'b', revision: 'rev-b' }
  const started = Promise.withResolvers()
  const continueFirst = Promise.withResolvers()
  const pending = runWithSavedPtcOrigin(first.parent, metadata, async () => {
    started.resolve()
    await continueFirst.promise
    assert.deepEqual(getSavedPtcOrigin(first), metadata)
    assert.equal(getSavedPtcOrigin(second), undefined)
    return 'completed'
  })

  await started.promise
  try {
    await assert.rejects(runWithSavedPtcOrigin(second.parent, other, async () => {
      assert.deepEqual(getSavedPtcOrigin(first), metadata)
      assert.deepEqual(getSavedPtcOrigin(second), other)
      assert.ok(Object.isFrozen(getSavedPtcOrigin(second)))
      assert.equal(getSavedPtcOrigin(inline), undefined)
      assert.equal(getSavedPtcOrigin({}), undefined)
      throw new Error('tool error')
    }), /tool error/)
    assert.equal(getSavedPtcOrigin(second), undefined)
  } finally {
    continueFirst.resolve()
    assert.equal(await pending, 'completed')
  }
  assert.equal(getSavedPtcOrigin(first), undefined)
})
