const activeOrigins = new Map()

export function getSavedPtcOrigin(exec) {
  // DSH puts the outer run_code execution token on each tool it dispatches.
  return activeOrigins.get(exec?.parent?.token ?? exec?.parent)
}

export async function runWithSavedPtcOrigin(token, origin, execute) {
  activeOrigins.set(token, Object.freeze(origin))
  try {
    // The DSH transport settles after its outstanding tool calls have drained.
    return await execute()
  } finally {
    activeOrigins.delete(token)
  }
}
